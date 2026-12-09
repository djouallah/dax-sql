// The financial functions in T-SQL, as duckdb-financial.js defines them, for Fabric's SQL endpoint:
// no list, no lambda and no recursive CTE. A list's sum is a subquery over GENERATE_SERIES (or
// OPENJSON for a table's cash flows), which computes each term in a derived table first (an
// aggregate of an expression reading an outer column and its own is refused); a solver's
// iterations are a fixed number of steps, each a CROSS APPLY. T-SQL's FLOAT has no NaN: the
// lowest FLOAT stands for one (isnan, tsql.js), the plan reading it as DAX's error.
import { financialArgs, financialDates } from '../functions/financial.js';

export const NAN = 'CAST(-1.7976931348623157E+308 AS FLOAT)';
const fl = x => `CAST(${x} AS FLOAT)`;
const pow = (a, b) => `POWER(${fl(a)}, ${b})`;
const trunc = x => `ROUND(${x}, 0, 1)`;
const bigint = x => `CAST(${trunc(x)} AS BIGINT)`;
const isfinite = x => `(${x} IS NOT NULL AND ABS(${x}) < 1e308)`;
// Days between two dates, as a FLOAT (DuckDB's b - a).
const diff = (a, b) => `CAST(DATEDIFF(DAY, ${a}, ${b}) AS FLOAT)`;
const series = (from, to) => `GENERATE_SERIES(CAST(${from} AS BIGINT), CAST(${to} AS BIGINT), CAST(1 AS BIGINT))`;
// The sum of expr over k from start to end - 1 (DuckDB's range(start, end)).
const sum = (end, expr, start = '0') =>
  `(SELECT SUM(fin_e) FROM (SELECT ${expr} AS fin_e FROM (SELECT value AS k FROM ${series(bigint(start), `${bigint(end)}-1`)}) AS fin_g) AS fin_t)`;
const annuity = (r, n) => `(CASE WHEN ${r} = 0 THEN ${n}
  WHEN ABS(${r}) * GREATEST(1,ABS(${n})) < 1e-5 THEN ${n}*(1+(${n}-1)*${r}/2*(1+(${n}-2)*${r}/3))
  ELSE (${pow(`1+${r}`, n)}-1)/${r} END)`;
// An error of DAX's for the coupon dates (no NaN for a date), as tsql.js's error.
const raise = msg => `CAST(CAST('${msg}' AS INT) AS VARCHAR(1))`;
const checked = (name, valid, expr) => `CASE WHEN ${valid} THEN ${expr} ELSE ${['COUPPCD', 'COUPNCD'].includes(name)
  ? raise(`${name}: invalid financial arguments`) : NAN} END`;
const TRUE = '1=1';
// A stage of FLOATs computed once, as a row OPENJSON reads back (each to its 17 digits): an
// iteration's stages, each reading the one before several times, are otherwise one expression
// that grows exponentially (Fabric expands a projection's columns where they are read, and
// gives up past 4 steps of RATE: "an expression services limit has been reached").
const once = cols => `* FROM OPENJSON(CONCAT('[[', ${cols.map(([e]) => `COALESCE(CONVERT(VARCHAR(40), ${fl(e)}, 3), 'null')`).join(`, ',', `)}, ']]'))
  WITH (${cols.map(([, as], i) => `${as} FLOAT '$[${i}]'`).join(', ')})`;

// Each stage can refer to the columns named by its predecessors: a select list, or a whole SELECT
// from its select list on (an aggregate's FROM, once's OPENJSON).
function bind(inputs, stages, body) {
  let from = `(SELECT ${inputs.join(', ')}) AS fin_input`;
  for (const [i, stage] of stages.entries()) from += ` CROSS APPLY (SELECT ${stage}) AS fin_s${i}`;
  return `(SELECT ${body} FROM ${from})`;
}

// Newton's method, as duckdb-financial.js's solve, in STEPS steps: a step that has converged
// keeps its value. A NULL (a zero derivative, a step past 1e10, a guess the inputs do not admit)
// is a value that is not finite, and stays NULL: T-SQL raises on an overflow (ANSI_WARNINGS on),
// so the steps never reach one. `admits`, when given, is the inputs' condition.
const STEPS = 40;
function solve(stage, guess, value, derivative, floor, failure, result = z => z, admits) {
  const tol = z => `1e-12*(1+ABS(${z}))`;
  stage(`CAST(${admits ? `CASE WHEN ${admits} THEN ${guess} END` : guess} AS FLOAT) AS fin_z0, CAST(1e308 AS FLOAT) AS fin_d0`);
  for (let i = 0; i < STEPS; i++) {
    const z = `fin_z${i}`, d = `fin_d${i}`, done = `${d}<=${tol(z)}`;
    stage(`CASE WHEN ${done} THEN NULL ELSE ${value(z)} END AS fin_v${i}, CASE WHEN ${done} THEN NULL ELSE ${derivative(z)} END AS fin_dv${i}`);
    const step = `(${z}-fin_v${i}/NULLIF(fin_dv${i},0))`;
    stage(once([[`CASE WHEN ${done} THEN ${z} WHEN ${step} <= ${floor} THEN (${z}+(${floor}))/2 WHEN ${step} > 1e10 THEN NULL ELSE ${step} END`, `fin_z${i + 1}`],
      [`CASE WHEN ${done} THEN ${d} WHEN ${step} <= ${floor} THEN 1e308 WHEN ${step} > 1e10 THEN NULL ELSE ABS(${step}-${z}) END`, `fin_d${i + 1}`]]));
  }
  const z = `fin_z${STEPS}`;
  return `CASE WHEN fin_d${STEPS}<=${tol(z)} AND ${isfinite(z)} THEN ${result(z)} ELSE ${failure} END`;
}

function loan(name, stage) {
  const ck = (cond, expr) => checked(name, cond, expr);
  const due = 'due IN (0,1)', rn = `r > -1 AND n>0 AND ${due}`;
  const terms = () => stage(`${annuity('r', 'n')} AS ann, ${pow('1+r', 'n')} AS gr`);
  const pmt = (f = 'fv') => `-(pv*gr+${f})/(ann*(1+r*due))`;
  const interest = k => `(CASE WHEN due=1 AND (${k})=1 THEN 0
    ELSE -r*(pv*${pow('1+r', `(${k})-1`)}+pay*(1+r*due)*${annuity('r', `((${k})-1)`)})/(1+r*due) END)`;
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
        sum('p2+1', name === 'CUMIPMT' ? interest('k') : `pay-${interest('k')}`, 'p1'));
    case 'NPER':
      stage('pay*(1+r*due) AS adj');
      return ck(`r > -1 AND ${due} AND (CASE WHEN r=0 THEN CASE WHEN pay<>0 THEN 1 ELSE 0 END ELSE CASE WHEN (adj-r*fv)/(adj+r*pv)>0 THEN 1 ELSE 0 END END)=1`,
        'CASE WHEN r=0 THEN -(pv+fv)/pay ELSE LOG((adj-r*fv)/(adj+r*pv))/LOG(1+r) END');
    case 'RATE': {
      const gr = z => pow(`1+${z}`, 'n'), dg = z => `n*${pow(`1+${z}`, 'n-1')}`;
      const da = z => `(CASE WHEN ABS(${z})*GREATEST(1,n)<1e-5 THEN n*(n-1)/2*(1+2*(n-2)*${z}/3)
        ELSE (${dg(z)}*${z}-(${gr(z)}-1))/(${z}*${z}) END)`;
      return ck(`n>0 AND guess > -1 AND ${due}`, solve(stage, 'guess',
        z => `pv*${gr(z)}+pay*(1+${z}*due)*${annuity(z, 'n')}+fv`,
        z => `pv*${dg(z)}+pay*(due*${annuity(z, 'n')}+(1+${z}*due)*${da(z)})`, '-1', NAN));
    }
    case 'ISPMT': return ck('n<>0', '-pv*r*(1-per/n)');
    case 'EFFECT': return ck(`r>0 AND ${trunc('n')}>=1`, `${pow(`1+r/${trunc('n')}`, trunc('n'))}-1`);
    case 'NOMINAL': return ck(`r>0 AND ${trunc('n')}>=1`, `${trunc('n')}*(${pow('1+r', `1/${trunc('n')}`)}-1)`);
    case 'RRI': return ck('n>0 AND pv<>0 AND fv/pv>=0', `${pow('fv/pv', '1/n')}-1`);
    case 'PDURATION': return ck('r>0 AND pv>0 AND fv>0', '(LOG(fv)-LOG(pv))/LOG(1+r)');
  }
}

function depreciation(name, stage) {
  const valid = 'cost>=0 AND salvage>=0 AND life>0';
  const ck = (cond, expr) => checked(name, `${valid} AND ${cond}`, expr);
  switch (name) {
    case 'SLN': return ck(TRUE, '(cost-salvage)/life');
    case 'SYD': return ck('per>0 AND per<=life', '(cost-salvage)*(life-per+1)*2/(life*(life+1))');
    case 'DB':
      stage(`CASE WHEN cost=0 THEN 0 ELSE ROUND(1-${pow('salvage/cost', '1/NULLIF(life,0)')},3) END AS rr`);
      stage('cost*rr*months/12 AS first_dep');
      return ck('months BETWEEN 1 AND 12 AND per BETWEEN 1 AND life+CASE WHEN months<12 THEN 1 ELSE 0 END',
        `CASE WHEN per=1 THEN first_dep ELSE (cost-first_dep)*${pow('1-rr', 'per-2')}*rr*
         CASE WHEN per>life THEN (12-months)/12 ELSE 1 END END`);
    case 'DDB': case 'VDB': {
      stage('GREATEST(0,1-factor/NULLIF(life,0)) AS rem');
      const book = k => `GREATEST(salvage,cost*${pow('rem', k)})`;
      if (name === 'DDB') return ck('per>0 AND per<=life AND factor>0', `${book('GREATEST(0,per-1)')}-${book('per')}`);
      const min = (end, expr) => `(SELECT MIN(fin_e) FROM (SELECT ${expr} AS fin_e FROM (SELECT value AS k FROM ${series('0', `${bigint(end)}-1`)}) AS fin_g) AS fin_t)`;
      const remaining = t => `LEAST(${book(`FLOOR(${t})`)}-(${t}-FLOOR(${t}))*(${book(`FLOOR(${t})`)}-${book(`FLOOR(${t})+1`)}),
        CASE WHEN noswitch<>0 OR ${t}=0 THEN GREATEST(cost,salvage)
        ELSE ${min(`CEILING(${t})`, `salvage+(${book('k')}-salvage)*(life-${t})/NULLIF(life-k,0)`)} END)`;
      return ck('factor>0 AND p1>=0 AND p2 BETWEEN p1 AND life', `${remaining('p1')}-${remaining('p2')}`);
    }
  }
}

const febEnd = d => `(MONTH(${d})=2 AND ${d}=EOMONTH(${d}))`;
function days30(a, b) {
  const us1 = `(DAY(${a})=31 OR ${febEnd(a)})`;
  const us2 = `((DAY(${b})=31 AND (DAY(${a})>=30 OR ${febEnd(a)})) OR (${febEnd(a)} AND ${febEnd(b)}))`;
  return `(360*(YEAR(${b})-YEAR(${a}))+30*(MONTH(${b})-MONTH(${a}))+CASE WHEN basis=4
    THEN LEAST(DAY(${b}),30)-LEAST(DAY(${a}),30)
    ELSE (CASE WHEN ${us2} THEN 30 ELSE DAY(${b}) END)-(CASE WHEN ${us1} THEN 30 ELSE DAY(${a}) END) END)`;
}
const days = (a, b) => `(CASE WHEN basis IN (0,4) THEN ${fl(days30(a, b))} ELSE ${diff(a, b)} END)`;
function yearFraction(dt = 'dt', mat = 'mat') {
  const leap = d => `DAY(EOMONTH(DATEFROMPARTS(YEAR(${d}),2,1)))=29`;
  return `(${days(dt, mat)}/(CASE WHEN basis IN (0,2,4) THEN 360 WHEN basis=3 THEN 365
    WHEN ${mat} > DATEADD(YEAR, 1, ${dt}) THEN
      ${diff(`DATEFROMPARTS(YEAR(${dt}),1,1)`, `DATEFROMPARTS(YEAR(${mat})+1,1,1)`)}/(YEAR(${mat})-YEAR(${dt})+1)
    WHEN (YEAR(${dt})=YEAR(${mat}) AND ${leap(dt)}) OR (${leap(dt)} AND MONTH(${dt})<=2)
      OR (${leap(mat)} AND ${mat}>=EOMONTH(DATEFROMPARTS(YEAR(${mat}),2,1))) THEN 366 ELSE 365 END))`;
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
      const v = 'mat>dt AND mat<=DATEADD(YEAR, 1, dt)';
      stage(`${diff('dt', 'mat')} AS d`);
      if (name === 'TBILLYIELD') return checked(name, `${v} AND price>0`, '(100-price)/price*360/d');
      if (name === 'TBILLPRICE') return checked(name, `${v} AND disc>0`, '100*(1-disc*d/360)');
      stage('1-disc*d/360 AS pr, CASE WHEN d=366 THEN 366e0 ELSE 365e0 END AS yr');
      return checked(name, `${v} AND disc>0 AND pr>0`, `CASE WHEN d<=182 THEN 365*disc/(360-disc*d)
        ELSE 2*(1/pr-1)/(d/yr+SQRT(${pow('d/yr', 2)}+(2*d/yr-1)*(1/pr-1))) END`);
    }
    case 'DOLLARDE': case 'DOLLARFR':
      stage(`${trunc('denom')} AS den`);
      stage(`${pow(10, 'CEILING(LOG10(GREATEST(1,den)))')} AS scale`);
      return checked(name, 'den>=1', `${trunc('val')}+(val-${trunc('val')})*${name === 'DOLLARDE' ? 'scale/den' : 'den/scale'}`);
  }
}

function bonds(name, stage) {
  if (!name.startsWith('COUP') && !['PRICE', 'YIELD', 'DURATION', 'MDURATION'].includes(name)) return;
  const valid = 'mat>dt AND basis IN (0,1,2,3,4) AND freq IN (1,2,4)';
  const ck = (expr, cond = TRUE) => checked(name, `${valid} AND ${cond}`, expr);
  stage('CAST(12/NULLIF(freq,0) AS INT) AS months_step');
  const couponDate = n => `(CASE WHEN mat=EOMONTH(mat) THEN EOMONTH(DATEADD(MONTH, -CAST((${n})*months_step AS INT), mat))
    ELSE DATEADD(MONTH, -CAST((${n})*months_step AS INT), mat) END)`;
  stage('DATEDIFF(MONTH,dt,mat)/NULLIF(months_step,0) AS approx');
  stage(`approx+CASE WHEN ${couponDate('approx')}>dt THEN 1 ELSE 0 END AS nc`);
  if (name === 'COUPNUM') return ck('nc');
  stage(`${couponDate('nc')} AS prevdt, ${couponDate('nc-1')} AS nextdt`);
  if (name === 'COUPPCD' || name === 'COUPNCD') return ck(name === 'COUPPCD' ? 'prevdt' : 'nextdt');
  stage(`CASE WHEN basis=1 THEN ${diff('prevdt', 'nextdt')} WHEN basis=3 THEN 365/freq ELSE 360/freq END AS period_days,
    ${days('prevdt', 'dt')} AS elapsed`);
  stage(`CASE WHEN basis IN (0,4) THEN period_days-elapsed ELSE ${diff('dt', 'nextdt')} END AS left_days`);
  if (name === 'COUPDAYS') return ck('period_days');
  if (name === 'COUPDAYBS') return ck('elapsed');
  if (name === 'COUPDAYSNC') return ck('left_days');
  stage('100*coupon/freq AS cp, left_days/period_days AS w');
  const cash = name.endsWith('DURATION') ? '(cp+CASE WHEN k=nc-1 THEN 100 ELSE 0 END)' : '(cp+CASE WHEN k=nc-1 THEN redeem ELSE 0 END)';
  const discounted = z => `${cash}/${pow(`1+${z}/freq`, 'k+w')}`;
  const pv = z => sum('nc', discounted(z));
  if (name.endsWith('DURATION')) return ck(`${sum('nc', `(k+w)*${discounted('yld')}`)}/(${pv('yld')}*freq)${name === 'MDURATION' ? '/(1+yld/freq)' : ''}`, 'coupon>=0 AND yld>=0');
  if (name === 'PRICE') return ck(`(CASE WHEN nc=1 THEN (redeem+cp)/(1+w*yld/freq)
    ELSE ${pv('yld')} END)-cp*elapsed/period_days`, 'coupon>=0 AND yld>=0 AND redeem>0');
  stage('price+cp*elapsed/period_days AS dirty');
  const solved = solve(stage, '0.05', z => `${pv(z)}-dirty`, z => sum('nc', `-(k+w)*${discounted(z)}/(freq+${z})`), '-freq', NAN);
  return ck(`CASE WHEN nc=1 THEN ((redeem+cp)/dirty-1)*freq/w ELSE ${solved} END`, 'coupon>=0 AND price>0 AND redeem>0');
}

// A coupon date k periods of months_step months from an anchor coupon (k < 0 before it); an
// anchor at the end of a month keeps its schedule at the ends of months.
const shifted = (anchor, k) => `(CASE WHEN ${anchor}=EOMONTH(${anchor}) THEN EOMONTH(DATEADD(MONTH, CAST((${k})*months_step AS INT), ${anchor}))
  ELSE DATEADD(MONTH, CAST((${k})*months_step AS INT), ${anchor}) END)`;
// A coupon period's normal length in days, of its start a and end b.
const normal = (a, b) => `(CASE WHEN basis=1 THEN ${diff(a, b)} WHEN basis=3 THEN 365/freq ELSE 360/freq END)`;
// ODDL's: at basis 2 too, the period's actual days (duckdb-financial.js).
const normalL = (a, b) => `(CASE WHEN basis IN (1,2) THEN ${diff(a, b)} WHEN basis=3 THEN 365/freq ELSE 360/freq END)`;
// Aggregates over the coupon periods q (q.a to q.b) around an anchor coupon, k0 to k1 periods
// from it, that `where` keeps: a stage's whole SELECT, of [aggregate, expression, name]s.
const overPeriods = (anchor, k0, k1, where, cols) => `${cols.map(([f, , as], i) => `${f}(fin_c${i}) AS ${as}`).join(', ')}
  FROM (SELECT ${cols.map(([, e], i) => `${e} AS fin_c${i}`).join(', ')}
    FROM ${series(k0, k1)} AS fin_g CROSS APPLY (SELECT ${shifted(anchor, 'fin_g.value-1')} AS a, ${shifted(anchor, 'fin_g.value')} AS b) AS q
    WHERE ${where}) AS fin_t`;
// The days of [lo, hi] (none when hi is not after lo).
const span = (lo, hi) => `(CASE WHEN ${hi}>${lo} THEN ${days(lo, hi)} ELSE 0 END)`;
// The periods from the anchor to the one holding d (a whole number, either side).
const reach = (anchor, d) => `CAST(FLOOR(CAST(DATEDIFF(MONTH,${anchor},${d}) AS FLOAT)/months_step) AS BIGINT)`;
const validBond = 'basis IN (0,1,2,3,4) AND freq IN (1,2,4)';

function interestAndOdd(name, stage) {
  switch (name) {
    case 'PRICEMAT': case 'YIELDMAT': {
      // Actual/actual: over YEARFRAC's year from issue to settlement (duckdb-financial.js).
      const days = y => diff(`DATEFROMPARTS(${y},1,1)`, `DATEFROMPARTS(${y}+1,1,1)`);
      const feb29 = y => `(${days(y)}=366 AND DATEFROMPARTS(${y},2,28) < dt AND DATEADD(day,1,DATEFROMPARTS(${y},2,28)) >= issue)`;
      const year = `(CASE WHEN YEAR(issue)=YEAR(dt) THEN ${days('YEAR(issue)')}
        WHEN dt<=DATEADD(year,1,issue) THEN CASE WHEN ${feb29('YEAR(issue)')} OR ${feb29('YEAR(dt)')} THEN 366 ELSE 365 END
        ELSE ${diff('DATEFROMPARTS(YEAR(issue),1,1)', 'DATEFROMPARTS(YEAR(dt)+1,1,1)')}/(YEAR(dt)-YEAR(issue)+1) END)`;
      const frac = (a, b) => `(CASE WHEN basis=1 THEN ${diff(a, b)}/${year}
        ELSE ${yearFraction(a, b)} END)`;
      stage(`${frac('issue', 'mat')} AS fim, ${frac('issue', 'dt')} AS fis, ${frac('dt', 'mat')} AS fsm`);
      const valid = 'mat>dt AND dt>=issue AND basis IN (0,1,2,3,4) AND rate>=0';
      if (name === 'PRICEMAT') return checked(name, `${valid} AND yld>=0`, '100*((1+fim*rate)/(1+fsm*yld)-fis*rate)');
      return checked(name, `${valid} AND price>0`, '((1+fim*rate)/(price/100+fis*rate)-1)/fsm');
    }
    case 'AMORLINC': case 'AMORDEGRC': {
      const valid = 'basis IN (0,1,3,4) AND rate>0 AND cost>=0 AND salvage>=0 AND per>=0 AND fper>=bought';
      stage(`${yearFraction('bought', 'fper')} AS yf, ${trunc('per')} AS p`);
      if (name === 'AMORLINC') {
        stage('cost*rate AS one, yf*rate*cost AS first_dep');
        stage(`${trunc('(cost-salvage-first_dep)/one')} AS whole`);
        return checked(name, valid, `CASE WHEN p=0 THEN first_dep WHEN p<=whole THEN one
          WHEN p=whole+1 THEN cost-salvage-one*whole-first_dep ELSE 0 END`);
      }
      // Power BI's rule, as duckdb-financial.js writes it.
      stage('rate*CASE WHEN 1/rate<=4 THEN 1.5 WHEN 1/rate<=6 THEN 2 ELSE 2.5 END AS rr, CEILING(1/rate-1e-9)-2 AS h');
      stage('ROUND(yf*rr*cost, 0) AS first_dep');
      // Its recursion, a period a step, up to PERIODS of them (past h + 1 a period is 0).
      const PERIODS = 60;
      stage('CAST(0 AS FLOAT) AS fin_n0, cost-first_dep AS fin_b0, first_dep AS fin_p0, CAST(NULL AS FLOAT) AS fin_x0');
      for (let i = 0; i < PERIODS; i++) {
        const [n, b, p, x] = ['n', 'b', 'p', 'x'].map(c => `fin_${c}${i}`);
        const on = `${n}<p AND ${n}<=h`;
        const nd = `CASE WHEN ${b}<salvage THEN 0 WHEN ${n}+1=h THEN ROUND(${b}*0.5, 0) WHEN ${n}+1=h+1 THEN ${x} ELSE ROUND(rr*${b}, 0) END`;
        const next = (expr, same) => `CASE WHEN ${on} THEN ${expr} ELSE ${same} END`;
        stage(once([[next(`${n}+1`, n), `fin_n${i + 1}`], [next(`${b}-${nd}`, b), `fin_b${i + 1}`], [next(nd, p), `fin_p${i + 1}`],
          [next(`CASE WHEN ${n}+1=h THEN ROUND(${b}*0.5, 0) ELSE ${x} END`, x), `fin_x${i + 1}`]]));
      }
      const last = PERIODS;
      return checked(name, `${valid} AND 1/rate>2 AND (p>h+1 OR fin_n${last}>=p)`, `CASE WHEN p>h+1 THEN 0 ELSE fin_p${last} END`);
    }
    case 'ACCRINT': {
      // (At basis 1 each part over the days of the period that ends at the first coupon:
      // duckdb-financial.js.)
      stage('CAST(12/NULLIF(freq,0) AS INT) AS months_step, issue AS st');
      stage(`${diff(shifted('fcoup', '-1'), 'fcoup')} AS e1`);
      stage(overPeriods('fcoup', `${reach('fcoup', 'st')}-1`, `${reach('fcoup', 'dt')}+2`, TRUE, [['SUM',
        `CASE WHEN LEAST(dt,q.b)<=GREATEST(st,q.a) THEN 0 WHEN q.a>=st AND q.b<=dt THEN 1
        ELSE ${span('GREATEST(st,q.a)', 'LEAST(dt,q.b)')}/(CASE WHEN basis=1 THEN e1 ELSE ${normal('q.a', 'q.b')} END) END`, 'part']]));
      return checked(name, `${validBond} AND dt>issue AND rate>0 AND par>0`, 'par*rate/freq*part');
    }
    case 'ODDFPRICE': case 'ODDFYIELD': {
      stage('CAST(12/NULLIF(freq,0) AS INT) AS months_step, 100*rate/freq AS cp');
      stage(overPeriods('fcoup', `${reach('fcoup', 'issue')}-1`, '0', 'q.b>issue', [
        ['SUM', `CASE WHEN q.a>=issue THEN 1 ELSE ${span('GREATEST(issue,q.a)', 'q.b')}/${normal('q.a', 'q.b')} END`, 'dc'],
        ['SUM', `${span('GREATEST(issue,q.a)', 'LEAST(dt,q.b)')}/${normal('q.a', 'q.b')}`, 'acc'],
        ['MAX', 'CASE WHEN q.a<=dt AND dt<q.b THEN q.a END', 'sqa'],
        ['MAX', 'CASE WHEN q.a<=dt AND dt<q.b THEN q.b END', 'sqb'],
        ['COUNT', 'CASE WHEN q.a>dt THEN 1 END', 'nq']]));
      stage(`nq+${span('dt', 'sqb')}/${normal('sqa', 'sqb')} AS lead, DATEDIFF(MONTH,fcoup,mat)/months_step AS m`);
      const price = z => `(redeem/${pow(`1+${z}/freq`, 'm+lead')}+cp*dc/${pow(`1+${z}/freq`, 'lead')}
        +${sum('m+1', `cp/${pow(`1+${z}/freq`, 'k+lead')}`, '1')}-cp*acc)`;
      const valid = `${validBond} AND mat>fcoup AND fcoup>dt AND dt>issue AND rate>=0 AND redeem>0`;
      if (name === 'ODDFPRICE') return checked(name, `${valid} AND yld>=0`, price('yld'));
      const h = '1e-7';
      return checked(name, `${valid} AND price>0`, solve(stage, '0.1', z => `${price(z)}-price`,
        z => `(${price(`(${z}+${h})`)}-${price(z)})/${h}`, '-freq', NAN, undefined, `${valid} AND price>0`));
    }
    case 'ODDLPRICE': case 'ODDLYIELD': {
      stage('CAST(12/NULLIF(freq,0) AS INT) AS months_step, 100*rate/freq AS cp');
      stage(overPeriods('lcoup', '1', `${reach('lcoup', 'mat')}+2`, 'q.a<mat', [
        ['SUM', `${span('q.a', 'LEAST(mat,q.b)')}/${normalL('q.a', 'q.b')}`, 'dc'],
        ['SUM', `${span('q.a', 'LEAST(dt,q.b)')}/${normalL('q.a', 'q.b')}`, 'acc'],
        ['SUM', `${span('GREATEST(dt,q.a)', 'LEAST(mat,q.b)')}/${normalL('q.a', 'q.b')}`, 'dsc']]));
      const valid = `${validBond} AND mat>dt AND dt>lcoup AND rate>=0 AND redeem>0`;
      if (name === 'ODDLPRICE') return checked(name, `${valid} AND yld>=0`, '(redeem+dc*cp)/(1+dsc*yld/freq)-acc*cp');
      return checked(name, `${valid} AND price>0`, '((redeem+dc*cp)/(price+acc*cp)-1)*freq/dsc');
    }
  }
}

// A table's cash flows: a JSON array of {amount, dt} (dax_cashflow, joined by STRING_AGG).
const FLOWS = 'OPENJSON(flows) WITH (amount FLOAT, dt DATE) AS f';
function cashflows(name, args) {
  const [list, rate, alt] = args;
  const over = expr => `(SELECT SUM(fin_e) FROM (SELECT ${expr} AS fin_e FROM ${FLOWS}) AS fin_t)`;
  const years = `${diff('first_dt', 'f.dt')}/365.0`;
  const val = z => over(`f.amount/${pow(`1+${z}`, years)}`);
  const inputs = [`CONCAT('[', ${list}, ']') AS flows`, `${fl(rate)} AS rr`];
  if (alt !== undefined) inputs.push(`${fl(alt)} AS alternate`);
  const stages = [`MIN(f.dt) AS first_dt, MIN(f.amount) AS lo, MAX(f.amount) AS hi FROM ${FLOWS}`], stage = s => stages.push(s);
  const failure = alt === undefined ? NAN : 'alternate';
  if (name === 'XNPV') return bind(inputs, stages, checked(name, 'rr > -1', val('rr')));
  // XIRR as duckdb-financial.js's: on v = 1 + rate, the root bracketed from 1 + guess by doubling
  // or halving, the bracket halved (BISECT steps, each once) until narrower than 1e-8 * max(1, lo)
  // with |f(lo)| < 1e-8 * |the amount on the first date|; the end away from the guess, less 1.
  // (A base of 0, v halved past 1: no term; Fabric raises on POWER(0, -t), and evaluates the
  // branches of a CASE it does not take.)
  const xf = v => over(`CASE WHEN 1+((${v})-1) > 0 THEN f.amount*${pow(`1+((${v})-1)`, `-(${years})`)} END`);
  const ok = 'rr > -1 AND lo < 0 AND hi > 0';
  stage(`CAST(CASE WHEN ${ok} THEN 1+rr END AS FLOAT) AS v0, (SELECT ABS(SUM(f.amount)) FROM ${FLOWS} WHERE f.dt = first_dt) AS s0`);
  stage(`CASE WHEN ${xf('v0')} >= 0 THEN 1 ELSE 0 END AS up`);
  // (Halved at most 20 times, a rate down to -99.9999%: past it a far flow's term overflows a FLOAT.)
  stage(`(SELECT MIN(value) FROM GENERATE_SERIES(1, 63) WHERE CASE WHEN up = 1 THEN CASE WHEN ${xf('v0*POWER(CAST(2 AS FLOAT), value)')} < 0 THEN 1 END
    WHEN value <= 20 AND ${xf('v0/POWER(CAST(2 AS FLOAT), value)')} >= 0 THEN 1 END = 1) AS jb`);
  stage(once([[`CASE WHEN up = 1 THEN v0*POWER(CAST(2 AS FLOAT), jb-1) ELSE v0/POWER(CAST(2 AS FLOAT), jb) END`, 'fin_lo0'],
    [`CASE WHEN up = 1 THEN v0*POWER(CAST(2 AS FLOAT), jb) ELSE v0/POWER(CAST(2 AS FLOAT), jb-1) END`, 'fin_hi0'], ['0', 'fin_done0']]));
  // 4 dyadic macro-steps of 9 bits each (512-way grid = 36 bisection bits total), finding the
  // exact sub-bit sb in 1..9 where Power BI's stopping rule first holds, with no window spools.
  for (let b = 0; b < XIRR_STEPS; b++) {
    const [lo, hi, done] = [`fin_lo${b}`, `fin_hi${b}`, `fin_done${b}`];
    const vk = idx => `(${lo}+(${idx})*(${hi}-${lo})/512.0)`;
    const term = idx => `CASE WHEN 1+(${vk(idx)}-1) > 0 THEN f.amount*${pow(`1+(${vk(idx)}-1)`, `-(${years})`)} END`;
    stage(`(SELECT COALESCE(MAX(CASE WHEN fin_fv >= 0 THEN fin_k END), 0) FROM (SELECT fin_k, SUM(fin_e) AS fin_fv FROM (SELECT CAST(g.value AS INT) AS fin_k, ${term('CAST(g.value AS FLOAT)')} AS fin_e FROM GENERATE_SERIES(CAST(0 AS BIGINT), CAST(511 AS BIGINT)) AS g CROSS JOIN ${FLOWS} WHERE ${done} = 0) AS fin_t GROUP BY fin_k) AS fin_g) AS fin_ks${b}`);
    const st = sb => `POWER(2, 9 - (${sb}))`;
    const k0 = sb => `((fin_ks${b} / ${st(sb)}) * ${st(sb)})`;
    stage(`(SELECT MIN(fin_sb) FROM (SELECT fin_sb, SUM(fin_e) AS fin_fv FROM (SELECT CAST(s.value AS INT) AS fin_sb, ${term(`CAST(${k0('CAST(s.value AS INT)')} AS FLOAT)`)} AS fin_e FROM GENERATE_SERIES(CAST(1 AS BIGINT), CAST(9 AS BIGINT)) AS s CROSS JOIN ${FLOWS} WHERE ${done} = 0) AS fin_t GROUP BY fin_sb) AS fin_s WHERE (CAST(${st('fin_sb')} AS FLOAT)*(${hi}-${lo})/512.0) < 1e-8*GREATEST(1.0, ${vk(`CAST(${k0('fin_sb')} AS FLOAT)`)}) AND ABS(fin_fv) < 1e-8*s0) AS fin_sb${b}`);
    const effSb = `COALESCE(fin_sb${b}, 9)`, effSt = st(effSb), effK0 = k0(effSb);
    const nlo = `CASE WHEN ${done} = 1 THEN ${lo} ELSE ${vk(`CAST(${effK0} AS FLOAT)`)} END`;
    const nhi = `CASE WHEN ${done} = 1 THEN ${hi} ELSE ${vk(`CAST((${effK0} + ${effSt}) AS FLOAT)`)} END`;
    const ndone = `CASE WHEN ${done} = 1 OR fin_sb${b} IS NOT NULL THEN 1 ELSE 0 END`;
    stage(once([[nlo, `fin_lo${b + 1}`], [nhi, `fin_hi${b + 1}`], [ndone, `fin_done${b + 1}`]]));
  }
  return bind(inputs, stages, `CASE WHEN v0 IS NOT NULL AND jb IS NOT NULL THEN CASE WHEN up = 1 THEN fin_hi${XIRR_STEPS} ELSE fin_lo${XIRR_STEPS} END - 1 ELSE ${failure} END`);
}
const XIRR_STEPS = 4;

function dateArg(sql, t) {
  return ['int', 'decimal', 'double'].includes(t)
    ? `DATEADD(DAY, CAST(${trunc(sql)} AS INT), CAST('1899-12-30' AS DATE))` : `CAST(${sql} AS DATE)`;
}

export function financialSQL(fn, args, nodes = []) {
  if (fn === 'dax_cashflow') {
    return `CAST(CONCAT('{"amount":', COALESCE(CONVERT(VARCHAR(40), ${fl(args[0])}, 3), 'null'), ',"dt":',
      COALESCE(QUOTENAME(CONVERT(VARCHAR(10), ${dateArg(args[1], nodes[1]?.t)}, 23), '"'), 'null'), '}') AS VARCHAR(MAX))`;
  }
  if (!fn.startsWith('dax_')) return;
  const name = fn.slice(4).toUpperCase(), spec = financialArgs[name];
  if (!spec) return;
  if (name === 'XNPV' || name === 'XIRR') return cashflows(name, args);
  const ids = spec.split(' ').map(s => s.split('=')[0]);
  const inputs = args.map((sql, i) => `${financialDates.has(ids[i]) ? dateArg(sql, nodes[i]?.t) : fl(sql)} AS ${ids[i]}`);
  const stages = [], stage = s => stages.push(s);
  return bind(inputs, stages, loan(name, stage) ?? depreciation(name, stage) ?? security(name, stage) ?? bonds(name, stage) ?? interestAndOdd(name, stage));
}
