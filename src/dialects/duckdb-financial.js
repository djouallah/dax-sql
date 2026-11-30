import { financialArgs } from '../functions/financial.js';

const bigint = x => `CAST(trunc(${x}) AS BIGINT)`;
const sequence = (end, start = '0') => `range(${bigint(start)}, ${bigint(end)})`;
const sum = (list, expr, v = 'k') => `list_sum(list_transform(${list}, lambda ${v}: ${expr}))`;
const annuity = (r, n) => `(CASE WHEN ${r} = 0 THEN ${n}
  WHEN abs(${r}) * greatest(1,abs(${n})) < 1e-5 THEN ${n}*(1+(${n}-1)*${r}/2*(1+(${n}-2)*${r}/3))
  ELSE (pow(1+${r},${n})-1)/${r} END)`;
// Arguments a function has no answer for: NaN, which the plan reads as DAX's error (IFERROR
// catches it); a date has no NaN, so a coupon date's is the error itself.
const checked = (name, valid, expr) => `CASE WHEN ${valid} THEN ${expr} ELSE ${['COUPPCD', 'COUPNCD'].includes(name)
  ? `error('${name}: invalid financial arguments')` : NAN} END`;
const NAN = "'NaN'::DOUBLE";

// Each stage can refer to the columns named by its predecessor. In particular, expensive
// input expressions (and expressions reading an outer row) appear only once.
function bind(inputs, stages, body) {
  let from = `(SELECT ${inputs.join(', ')}) AS fin_input`;
  for (const [i, stage] of stages.entries()) from += ` CROSS JOIN LATERAL (SELECT ${stage}) AS fin_s${i}`;
  return `(SELECT ${body} FROM ${from})`;
}

// Stop on the Newton step, not the cash residual: multiplying all cash flows by a
// constant must not change the rate. Bisect back towards the domain boundary when a
// step would leave it. Failure, including a zero derivative, is not a last-guess answer.
function solve(guess, value, derivative, floor, failure, result = 'z') {
  return `(WITH RECURSIVE fin_root(i, z, delta) AS (
    SELECT 0, CAST(${guess} AS DOUBLE), CAST('Infinity' AS DOUBLE)
    UNION ALL SELECT i+1, nz, CASE WHEN step <= ${floor} THEN CAST('Infinity' AS DOUBLE) ELSE abs(step-z) END FROM fin_root
    CROSS JOIN LATERAL (SELECT ${value} AS err, ${derivative} AS slope) AS fin_eval
    CROSS JOIN LATERAL (SELECT z-err/nullif(slope,0) AS step) AS fin_step
    CROSS JOIN LATERAL (SELECT CASE WHEN step <= ${floor} THEN (z+(${floor}))/2 ELSE step END AS nz) AS fin_move
    WHERE i<100 AND delta>1e-12*(1+abs(z)) AND isfinite(z))
    SELECT CASE WHEN delta<=1e-12*(1+abs(z)) AND isfinite(z) THEN ${result} ELSE ${failure} END
    FROM (SELECT * FROM fin_root ORDER BY i DESC LIMIT 1) AS fin_last)`;
}

function loan(name, stage) {
  const ck = (cond, expr) => checked(name, cond, expr);
  const due = 'due IN (0,1)', rn = `r > -1 AND n>0 AND ${due}`;
  const terms = () => stage(`${annuity('r', 'n')} AS ann, pow(1+r,n) AS gr`);
  const pmt = (f = 'fv') => `-(pv*gr+${f})/(ann*(1+r*due))`;
  const interest = k => `(CASE WHEN due=1 AND (${k})=1 THEN 0
    ELSE -r*(pv*pow(1+r,(${k})-1)+pay*(1+r*due)*${annuity('r', `((${k})-1)`)})/(1+r*due) END)`;
  switch (name) {
    case 'PMT': terms(); return ck(rn, pmt());
    case 'PV': terms(); return ck(`r > -1 AND ${due}`, '-(fv+pay*(1+r*due)*ann)/gr');
    case 'FV': terms(); return ck(`r > -1 AND ${due}`, '-(pv*gr+pay*(1+r*due)*ann)');
    case 'IPMT': case 'PPMT':
      terms(); stage(`${pmt()} AS pay`); stage(`${interest('per')} AS intr`);
      return ck(`${rn} AND per BETWEEN 1 AND n`, name === 'IPMT' ? 'intr' : 'pay-intr');
    case 'CUMIPMT': case 'CUMPRINC':
      terms(); stage(`${pmt('0')} AS pay`);
      return ck(`${rn} AND r>0 AND pv>0 AND p1>=1 AND p2 BETWEEN p1 AND n`,
        sum(sequence('p2+1', 'p1'), name === 'CUMIPMT' ? interest('k') : `pay-${interest('k')}`));
    case 'NPER':
      stage('pay*(1+r*due) AS adj');
      return ck(`r > -1 AND ${due} AND (CASE WHEN r=0 THEN pay<>0 ELSE (adj-r*fv)/(adj+r*pv)>0 END)`,
        'CASE WHEN r=0 THEN -(pv+fv)/pay ELSE ln((adj-r*fv)/(adj+r*pv))/ln(1+r) END');
    case 'RATE': {
      const ann = annuity('z', 'n'), gr = 'pow(1+z,n)', dg = 'n*pow(1+z,n-1)';
      const da = `(CASE WHEN abs(z)*greatest(1,n)<1e-5 THEN n*(n-1)/2*(1+2*(n-2)*z/3)
        ELSE (${dg}*z-(${gr}-1))/(z*z) END)`;
      return ck(`n>0 AND guess > -1 AND ${due}`, solve('guess', `pv*${gr}+pay*(1+z*due)*${ann}+fv`,
        `pv*${dg}+pay*(due*${ann}+(1+z*due)*${da})`, '-1', NAN));
    }
    case 'ISPMT': return ck('n<>0', '-pv*r*(1-per/n)');
    case 'EFFECT': return ck('r>0 AND trunc(n)>=1', 'pow(1+r/trunc(n),trunc(n))-1');
    case 'NOMINAL': return ck('r>0 AND trunc(n)>=1', 'trunc(n)*(pow(1+r,1/trunc(n))-1)');
    case 'RRI': return ck('n>0 AND pv<>0 AND fv/pv>=0', 'pow(fv/pv,1/n)-1');
    case 'PDURATION': return ck('r>0 AND pv>0 AND fv>0', '(ln(fv)-ln(pv))/ln(1+r)');
  }
}

function depreciation(name, stage) {
  const valid = 'cost>=0 AND salvage>=0 AND life>0';
  const ck = (cond, expr) => checked(name, `${valid} AND ${cond}`, expr);
  switch (name) {
    case 'SLN': return ck('TRUE', '(cost-salvage)/life');
    case 'SYD': return ck('per>0 AND per<=life', '(cost-salvage)*(life-per+1)*2/(life*(life+1))');
    case 'DB':
      stage('CASE WHEN cost=0 THEN 0 ELSE round(1-pow(salvage/cost,1/nullif(life,0)),3) END AS rr');
      stage('cost*rr*months/12 AS first_dep');
      return ck('months BETWEEN 1 AND 12 AND per BETWEEN 1 AND life+CASE WHEN months<12 THEN 1 ELSE 0 END',
        `CASE WHEN per=1 THEN first_dep ELSE (cost-first_dep)*pow(1-rr,per-2)*rr*
         CASE WHEN per>life THEN (12-months)/12 ELSE 1 END END`);
    case 'DDB': case 'VDB': {
      stage('greatest(0,1-factor/nullif(life,0)) AS rem');
      const book = k => `greatest(salvage,cost*pow(rem,${k}))`;
      if (name === 'DDB') return ck('per>0 AND per<=life AND factor>0', `${book('greatest(0,per-1)')}-${book('per')}`);
      // The best straight-line switch up to t minimizes the remaining book value at t.
      // Prior to switching, book(k) is the ordinary declining-balance schedule.
      const remaining = t => `least(${book(`floor(${t})`)}-(${t}-floor(${t}))*(${book(`floor(${t})`)}-${book(`floor(${t})+1`)}),
        CASE WHEN noswitch<>0 OR ${t}=0 THEN greatest(cost,salvage)
        ELSE list_min(list_transform(${sequence(`ceil(${t})`)}, lambda k:
          salvage+(${book('k')}-salvage)*(life-${t})/nullif(life-k,0))) END)`;
      return ck('factor>0 AND p1>=0 AND p2 BETWEEN p1 AND life', `${remaining('p1')}-${remaining('p2')}`);
    }
  }
}

const febEnd = d => `(month(${d})=2 AND ${d}=last_day(${d}))`;
function days30(a, b) {
  const us1 = `(day(${a})=31 OR ${febEnd(a)})`;
  const us2 = `((day(${b})=31 AND (day(${a})>=30 OR ${febEnd(a)})) OR (${febEnd(a)} AND ${febEnd(b)}))`;
  return `(360*(year(${b})-year(${a}))+30*(month(${b})-month(${a}))+CASE WHEN basis=4
    THEN least(day(${b}),30)-least(day(${a}),30)
    ELSE (CASE WHEN ${us2} THEN 30 ELSE day(${b}) END)-(CASE WHEN ${us1} THEN 30 ELSE day(${a}) END) END)`;
}
const days = (a, b) => `(CASE WHEN basis IN (0,4) THEN ${days30(a, b)} ELSE ${b}-${a} END)`;
function yearFraction() {
  // Actual/actual: up to a year use the leap-day rule; over a year use the average
  // length of the calendar years touched (including the year of maturity).
  const leap = d => `day(last_day(make_date(year(${d}),2,1)))=29`;
  return `(${days('dt', 'mat')}/(CASE WHEN basis IN (0,2,4) THEN 360 WHEN basis=3 THEN 365
    WHEN mat > dt + INTERVAL 1 YEAR THEN
      (make_date(year(mat)+1,1,1)-make_date(year(dt),1,1))/(year(mat)-year(dt)+1)
    WHEN (year(dt)=year(mat) AND ${leap('dt')}) OR (${leap('dt')} AND month(dt)<=2)
      OR (${leap('mat')} AND mat>=last_day(make_date(year(mat),2,1))) THEN 366 ELSE 365 END))`;
}

function security(name, stage) {
  const valid = 'mat>dt AND basis IN (0,1,2,3,4)';
  const ck = (v, expr) => checked(name, `${valid} AND ${v}`, expr);
  switch (name) {
    case 'DISC': case 'INTRATE': case 'RECEIVED': case 'PRICEDISC': case 'YIELDDISC': case 'ACCRINTM':
      stage(`${yearFraction()} AS yf`);
      if (name === 'DISC') return ck('price>0 AND redeem>0', '(redeem-price)/redeem/yf');
      if (name === 'INTRATE') return ck('investment>0 AND redeem>0', '(redeem-investment)/investment/yf');
      if (name === 'RECEIVED') return ck('investment>0 AND disc>0 AND disc*yf<1', 'investment/(1-disc*yf)');
      if (name === 'PRICEDISC') return ck('disc>0 AND redeem>0', 'redeem*(1-disc*yf)');
      if (name === 'ACCRINTM') return ck('coupon>0 AND par>0', 'coupon*par*yf');
      return ck('price>0 AND redeem>0', '(redeem-price)/price/yf');
    case 'TBILLPRICE': case 'TBILLYIELD': case 'TBILLEQ': {
      const v = 'mat>dt AND mat<=dt+INTERVAL 1 YEAR';
      stage('mat-dt AS d');
      if (name === 'TBILLYIELD') return checked(name, `${v} AND price>0`, '(100-price)/price*360/d');
      if (name === 'TBILLPRICE') return checked(name, `${v} AND disc>0`, '100*(1-disc*d/360)');
      stage('1-disc*d/360 AS pr, CASE WHEN d=366 THEN 366 ELSE 365 END AS yr');
      return checked(name, `${v} AND disc>0 AND pr>0`, `CASE WHEN d<=182 THEN 365*disc/(360-disc*d)
        ELSE 2*(1/pr-1)/(d/yr+sqrt(pow(d/yr,2)+(2*d/yr-1)*(1/pr-1))) END`);
    }
    case 'DOLLARDE': case 'DOLLARFR':
      stage('trunc(denom) AS den');
      stage('pow(10,ceil(log10(greatest(1,den)))) AS scale');
      return checked(name, 'den>=1', `trunc(val)+(val-trunc(val))*${name === 'DOLLARDE' ? 'scale/den' : 'den/scale'}`);
  }
}

function bonds(name, stage) {
  if (!name.startsWith('COUP') && !['PRICE', 'YIELD', 'DURATION'].includes(name)) return;
  const valid = 'mat>dt AND basis IN (0,1,2,3,4) AND freq IN (1,2,4)';
  const ck = (expr, cond = 'TRUE') => checked(name, `${valid} AND ${cond}`, expr);
  stage(`CAST(12/nullif(freq,0) AS INTEGER) AS months_step`);
  // Anchor every coupon directly to maturity, preserving end-of-month schedules.
  const couponDate = n => `(CASE WHEN mat=last_day(mat) THEN last_day(mat-to_months(CAST((${n})*months_step AS INTEGER)))
    ELSE CAST(mat-to_months(CAST((${n})*months_step AS INTEGER)) AS DATE) END)`;
  stage(`date_diff('month',dt,mat)//nullif(months_step,0) AS approx`);
  stage(`approx+CASE WHEN ${couponDate('approx')}>dt THEN 1 ELSE 0 END AS nc`);
  if (name === 'COUPNUM') return ck('nc');
  stage(`${couponDate('nc')} AS prevdt, ${couponDate('nc-1')} AS nextdt`);
  if (name === 'COUPPCD' || name === 'COUPNCD') return ck(name === 'COUPPCD' ? 'prevdt' : 'nextdt');
  stage(`CASE WHEN basis=1 THEN nextdt-prevdt WHEN basis=3 THEN 365/freq ELSE 360/freq END AS period_days,
    ${days('prevdt', 'dt')} AS elapsed`);
  stage('CASE WHEN basis IN (0,4) THEN period_days-elapsed ELSE nextdt-dt END AS left_days');
  if (name === 'COUPDAYS') return ck('period_days');
  if (name === 'COUPDAYBS') return ck('elapsed');
  if (name === 'COUPDAYSNC') return ck('left_days');
  stage('100*coupon/freq AS cp, left_days/period_days AS w');
  const cash = name === 'DURATION' ? '(cp+CASE WHEN k=nc-1 THEN 100 ELSE 0 END)' : '(cp+CASE WHEN k=nc-1 THEN redeem ELSE 0 END)';
  const discounted = z => `${cash}/pow(1+${z}/freq,k+w)`;
  const list = sequence('nc'), pv = z => sum(list, discounted(z));
  if (name === 'DURATION') return ck(`${sum(list, `(k+w)*${discounted('yld')}`)}/(${pv('yld')}*freq)`, 'coupon>=0 AND yld>=0');
  if (name === 'PRICE') return ck(`(CASE WHEN nc=1 THEN (redeem+cp)/(1+w*yld/freq)
    ELSE ${pv('yld')} END)-cp*elapsed/period_days`, 'coupon>=0 AND yld>=0 AND redeem>0');
  stage('price+cp*elapsed/period_days AS dirty');
  return ck(`CASE WHEN nc=1 THEN ((redeem+cp)/dirty-1)*freq/w ELSE
    ${solve('0.05', `${pv('z')}-dirty`, sum(list, `-(k+w)*${discounted('z')}/(freq+z)`), '-freq', NAN)} END`,
  'coupon>=0 AND price>0 AND redeem>0');
}

function cashflows(name, args) {
  const [flows, rate, alt] = args;
  const val = z => sum('flows', `f.amount/pow(1+${z},(f.dt-first_dt)/365.0)`, 'f');
  const slope = sum('flows', '-((f.dt-first_dt)/365.0)*f.amount/pow(1+z,1+(f.dt-first_dt)/365.0)', 'f');
  const inputs = [`CAST('[' || ${flows} || ']' AS JSON)::STRUCT(amount DOUBLE, dt DATE)[] AS flows`, `CAST(${rate} AS DOUBLE) AS rr`];
  if (alt !== undefined) inputs.push(`CAST(${alt} AS DOUBLE) AS alternate`);
  const failure = alt === undefined ? NAN : 'alternate';
  // XIRR's rate accuracy is 0.000001 percentage points; do not report the last
  // few machine-dependent solver digits as additional financial precision.
  const body = name === 'XNPV' ? checked(name, 'rr > -1', val('rr'))
    : `CASE WHEN rr > -1 AND list_min(list_transform(flows, lambda f: f.amount)) < 0
      AND list_max(list_transform(flows, lambda f: f.amount)) > 0 THEN ${solve('rr', val('z'), slope, '-1', failure, 'round(z,8)')} ELSE ${failure} END`;
  return bind(inputs, ['list_min(list_transform(flows, lambda f: f.dt)) AS first_dt'], body);
}

function dateArg(sql, t) {
  return ['int', 'decimal', 'double'].includes(t)
    ? `(DATE '1899-12-30' + CAST(trunc(${sql}) AS INTEGER))` : `CAST(${sql} AS DATE)`;
}

export function financialSQL(fn, args, nodes = []) {
  if (fn === 'dax_cashflow') return `CAST(to_json(struct_pack(amount := CAST(${args[0]} AS DOUBLE), dt := ${dateArg(args[1], nodes[1]?.t)})) AS VARCHAR)`;
  if (!fn.startsWith('dax_')) return;
  const name = fn.slice(4).toUpperCase(), spec = financialArgs[name];
  if (!spec) return;
  if (name === 'XNPV' || name === 'XIRR') return cashflows(name, args);
  const ids = spec.split(' ').map(s => s.split('=')[0]);
  const inputs = args.map((sql, i) => `${['dt', 'mat'].includes(ids[i]) ? dateArg(sql, nodes[i]?.t) : `CAST(${sql} AS DOUBLE)`} AS ${ids[i]}`);
  const stages = [], stage = s => stages.push(s);
  return bind(inputs, stages, loan(name, stage) ?? depreciation(name, stage) ?? security(name, stage) ?? bonds(name, stage));
}
