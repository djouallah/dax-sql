// DataFusion-specific financial functions that need list/range iteration or multi-stage CTEs
// without LATERAL or list lambdas: VDB, COUPDAYBS, PRICE, YIELD, DURATION, MDURATION,
// ACCRINT, ODDFPRICE, ODDFYIELD, ODDLPRICE, ODDLYIELD.
import { financialArgs, financialDates } from '../functions/financial.js';

const NAN = "'NaN'::DOUBLE";
const sub = (a, b) => `(CAST(${a} AS BIGINT)-CAST(${b} AS BIGINT))`;
const months = n => `CAST(CONCAT(${n}, ' months') AS INTERVAL)`;
const daysInt = n => `CAST(CONCAT(${n}, ' days') AS INTERVAL)`;
const yearOf = d => `date_part('year',${d})`;
const monthOf = d => `date_part('month',${d})`;
const dayOf = d => `date_part('day',${d})`;
const lastDay = d => `CAST(date_trunc('month',${d})+INTERVAL '1 month'-INTERVAL '1 day' AS DATE)`;
const monthsBetween = (a, b) => `((${yearOf(b)}-${yearOf(a)})*12+${monthOf(b)}-${monthOf(a)})`;
const idiv = (a, b) => `(CAST(${a} AS BIGINT)/CAST(${b} AS BIGINT))`;
const dateArg = (sql, t) => (['int', 'decimal', 'double'].includes(t)
  ? `(DATE '1899-12-30' + ${daysInt(`CAST(trunc(${sql}) AS INTEGER)`)})` : `CAST(${sql} AS DATE)`);

const febEnd = d => `(${monthOf(d)}=2 AND ${d}=${lastDay(d)})`;
const days30Us = (a, b) => {
  const us1 = `(${dayOf(a)}=31 OR ${febEnd(a)})`;
  const us2 = `((${dayOf(b)}=31 AND (${dayOf(a)}>=30 OR ${febEnd(a)})) OR (${febEnd(a)} AND ${febEnd(b)}))`;
  return `(360*(${yearOf(b)}-${yearOf(a)})+30*(${monthOf(b)}-${monthOf(a)})+(CASE WHEN ${us2} THEN 30 ELSE ${dayOf(b)} END)-(CASE WHEN ${us1} THEN 30 ELSE ${dayOf(a)} END))`;
};
const days30Eu = (a, b) => `(360*(${yearOf(b)}-${yearOf(a)})+30*(${monthOf(b)}-${monthOf(a)})+least(${dayOf(b)},30)-least(${dayOf(a)},30))`;
const days = (a, b) => `(CASE WHEN basis=0 THEN CAST(${days30Us(a, b)} AS DOUBLE) WHEN basis=4 THEN CAST(${days30Eu(a, b)} AS DOUBLE) ELSE CAST(${sub(b, a)} AS DOUBLE) END)`;
const span = (lo, hi) => `(CASE WHEN ${hi}>${lo} THEN ${days(lo, hi)} ELSE 0.0 END)`;
const shifted = (anchor, k) => `(CASE WHEN ${anchor}=${lastDay(anchor)} THEN ${lastDay(`CAST(${anchor}+${months(`CAST((${k})*months_step AS INTEGER)`)} AS DATE)`)} ELSE CAST(${anchor}+${months(`CAST((${k})*months_step AS INTEGER)`)} AS DATE) END)`;
const normal = (a, b) => `(CASE WHEN basis=1 THEN CAST(${sub(b, a)} AS DOUBLE) WHEN basis=3 THEN 365.0/freq ELSE 360.0/freq END)`;
const normalL = (a, b) => `(CASE WHEN basis IN (1,2) THEN CAST(${sub(b, a)} AS DOUBLE) WHEN basis=3 THEN 365.0/freq ELSE 360.0/freq END)`;
const reach = (anchor, d) => `CAST(floor(CAST(${monthsBetween(anchor, d)} AS DOUBLE)/months_step) AS BIGINT)`;
const checked = (valid, expr) => `CASE WHEN ${valid} THEN ${expr} ELSE ${NAN} END`;
const validBond = 'basis IN (0,1,2,3,4) AND freq IN (1,2,4)';

export const DATAFUSION_EXTRA_FINANCIAL = new Set([
  'VDB', 'COUPDAYBS', 'COUPDAYSNC', 'PRICE', 'YIELD', 'DURATION', 'MDURATION',
  'ACCRINT', 'ODDFPRICE', 'ODDFYIELD', 'ODDLPRICE', 'ODDLYIELD',
]);

function vdb(inputs) {
  const book = k => `greatest(salvage, cost * pow(rem, ${k}))`;
  const remAt = (t, tag) => `fin_${tag} AS (
    SELECT least(${book(`floor(${t})`)} - (${t} - floor(${t})) * (${book(`floor(${t})`)} - ${book(`floor(${t})+1`)}),
      CASE WHEN noswitch <> 0 OR ${t} = 0 THEN greatest(cost, salvage)
      ELSE (SELECT MIN(salvage + (${book('k')} - salvage) * (life - ${t}) / nullif(life - k, 0))
            FROM (SELECT *, UNNEST(range(CAST(0 AS BIGINT), GREATEST(CAST(ceil(${t}) AS BIGINT), 1))) AS k FROM fin_s0)) END) AS ${tag}
    FROM fin_s0)`;
  const ctes = [
    `fin_in AS (SELECT ${inputs.join(', ')})`,
    `fin_s0 AS (SELECT *, greatest(0.0, 1.0 - factor / nullif(life, 0)) AS rem FROM fin_in)`,
    remAt('p1', 'r1'),
    remAt('p2', 'r2'),
  ];
  return `(WITH ${ctes.join(', ')} SELECT ${checked('cost>=0 AND salvage>=0 AND life>0 AND factor>0 AND p1>=0 AND p2 BETWEEN p1 AND life', 'fin_r1.r1 - fin_r2.r2')} FROM fin_s0, fin_r1, fin_r2)`;
}

function coupdaybs(name, args, nodes) {
  // basis may be an outer column; dt, mat, freq are constants in adv-fn-coupon-bases.
  const dt = dateArg(args[0], nodes[0]?.t), mat = dateArg(args[1], nodes[1]?.t);
  const freq = `CAST(${args[2]} AS DOUBLE)`, basis = `CAST(${args[3]} AS DOUBLE)`;
  const couponDate = n => `(CASE WHEN mat=${lastDay('mat')} THEN ${lastDay(`CAST(mat-${months(`CAST((${n})*months_step AS INTEGER)`)} AS DATE)`)} ELSE CAST(mat-${months(`CAST((${n})*months_step AS INTEGER)`)} AS DATE) END)`;
  const ctes = [
    `fin_in AS (SELECT ${dt} AS dt, ${mat} AS mat, ${freq} AS freq)`,
    `fin_s0 AS (SELECT *, CAST(12/nullif(freq,0) AS INTEGER) AS months_step FROM fin_in)`,
    `fin_s1 AS (SELECT *, ${idiv(monthsBetween('dt', 'mat'), 'nullif(months_step,0)')} AS approx FROM fin_s0)`,
    `fin_s2 AS (SELECT *, approx + CASE WHEN ${couponDate('approx')} > dt THEN 1 ELSE 0 END AS nc FROM fin_s1)`,
    `fin_s3 AS (SELECT *, ${couponDate('nc')} AS prevdt, ${couponDate('nc-1')} AS nextdt FROM fin_s2)`,
    `fin_s4 AS (SELECT mat>dt AND freq IN (1,2,4) AS ok,
      CAST(${days30Us('prevdt', 'dt')} AS DOUBLE) AS bs0, CAST(${days30Eu('prevdt', 'dt')} AS DOUBLE) AS bs4, CAST(${sub('dt', 'prevdt')} AS DOUBLE) AS bsa,
      360.0/freq - CAST(${days30Us('prevdt', 'dt')} AS DOUBLE) AS nc0, 360.0/freq - CAST(${days30Eu('prevdt', 'dt')} AS DOUBLE) AS nc4, CAST(${sub('nextdt', 'dt')} AS DOUBLE) AS nca FROM fin_s3)`,
  ];
  const val = col => `(WITH ${ctes.join(', ')} SELECT ${col} FROM fin_s4)`;
  const p = name === 'COUPDAYBS' ? 'bs' : 'nc';
  return `(CASE WHEN (${val('ok')}) AND (${basis}) IN (0,1,2,3,4) THEN CASE WHEN (${basis})=0 THEN ${val(`${p}0`)} WHEN (${basis})=4 THEN ${val(`${p}4`)} ELSE ${val(`${p}a`)} END ELSE ${NAN} END)`;
}

function bondStages(inputs) {
  const couponDate = n => `(CASE WHEN mat=${lastDay('mat')} THEN ${lastDay(`CAST(mat-${months(`CAST((${n})*months_step AS INTEGER)`)} AS DATE)`)} ELSE CAST(mat-${months(`CAST((${n})*months_step AS INTEGER)`)} AS DATE) END)`;
  return [
    `fin_in AS (SELECT ${inputs.join(', ')})`,
    `fin_s0 AS (SELECT *, CAST(12/nullif(freq,0) AS INTEGER) AS months_step FROM fin_in)`,
    `fin_s1 AS (SELECT *, ${idiv(monthsBetween('dt', 'mat'), 'nullif(months_step,0)')} AS approx FROM fin_s0)`,
    `fin_s2 AS (SELECT *, approx + CASE WHEN ${couponDate('approx')} > dt THEN 1 ELSE 0 END AS nc FROM fin_s1)`,
    `fin_s3 AS (SELECT *, ${couponDate('nc')} AS prevdt, ${couponDate('nc-1')} AS nextdt FROM fin_s2)`,
    `fin_s4 AS (SELECT *, CASE WHEN basis=1 THEN CAST(${sub('nextdt', 'prevdt')} AS DOUBLE) WHEN basis=3 THEN 365.0/freq ELSE 360.0/freq END AS period_days, ${days('prevdt', 'dt')} AS elapsed FROM fin_s3)`,
    `fin_s5 AS (SELECT *, CASE WHEN basis IN (0,4) THEN period_days-elapsed ELSE CAST(${sub('nextdt', 'dt')} AS DOUBLE) END AS left_days FROM fin_s4)`,
    `fin_s6 AS (SELECT *, 100.0*coupon/freq AS cp, left_days/period_days AS w FROM fin_s5)`,
  ];
}

function bond(name, inputs) {
  const ctes = bondStages(inputs);
  const valid = `mat>dt AND ${validBond}`;
  const cash = name.endsWith('DURATION') ? '(cp+CASE WHEN k=nc-1 THEN 100.0 ELSE 0.0 END)' : '(cp+CASE WHEN k=nc-1 THEN redeem ELSE 0.0 END)';
  const disc = z => `${cash}/pow(1.0+${z}/freq, k+w)`;
  ctes.push(`fin_k AS (SELECT *, UNNEST(range(CAST(0 AS BIGINT), GREATEST(CAST(nc AS BIGINT), 1))) AS k FROM fin_s6)`);
  if (name === 'DURATION' || name === 'MDURATION') {
    ctes.push(`fin_agg AS (SELECT SUM(${disc('yld')}) AS pv, SUM((k+w)*${disc('yld')}) AS wpv FROM fin_k)`);
    const expr = `fin_agg.wpv/(fin_agg.pv*freq)${name === 'MDURATION' ? '/(1.0+yld/freq)' : ''}`;
    return `(WITH ${ctes.join(', ')} SELECT ${checked(`${valid} AND coupon>=0 AND yld>=0`, expr)} FROM fin_s6, fin_agg)`;
  }
  if (name === 'PRICE') {
    ctes.push(`fin_agg AS (SELECT SUM(${disc('yld')}) AS pv FROM fin_k)`);
    return `(WITH ${ctes.join(', ')} SELECT ${checked(`${valid} AND coupon>=0 AND yld>=0 AND redeem>0`, `(CASE WHEN nc=1 THEN (redeem+cp)/(1.0+w*yld/freq) ELSE fin_agg.pv END)-cp*elapsed/period_days`)} FROM fin_s6, fin_agg)`;
  }
  // YIELD: 12 unrolled Newton steps over fin_k.
  ctes.push(`fin_d AS (SELECT price+cp*elapsed/period_days AS dirty FROM fin_s6)`);
  ctes.push(`fin_z0 AS (SELECT 0.05 AS z, 1e308 AS delta)`);
  const STEPS = 12;
  for (let i = 0; i < STEPS; i++) {
    ctes.push(`fin_z${i + 1} AS (
      SELECT CASE WHEN delta <= 1e-12*(1.0+abs(z)) THEN z
        WHEN z - err/nullif(drv,0.0) <= -freq THEN (z - freq)/2.0
        ELSE z - err/nullif(drv,0.0) END AS z,
        CASE WHEN delta <= 1e-12*(1.0+abs(z)) THEN delta
        WHEN z - err/nullif(drv,0.0) <= -freq THEN 1e308
        ELSE abs(err/nullif(drv,0.0)) END AS delta
      FROM (
        SELECT MAX(z) AS z, MAX(delta) AS delta, MAX(fin_k.freq) AS freq,
          SUM(${disc('z')}) - MAX(fin_d.dirty) AS err,
          SUM(-(k+w)*${disc('z')}/(fin_k.freq+z)) AS drv
        FROM fin_k CROSS JOIN fin_d CROSS JOIN fin_z${i}
      ))`);
  }
  const ans = `CASE WHEN nc=1 THEN ((redeem+cp)/fin_d.dirty-1.0)*freq/w WHEN fin_z${STEPS}.delta <= 1e-12*(1.0+abs(fin_z${STEPS}.z)) AND abs(fin_z${STEPS}.z) < 1e308 THEN fin_z${STEPS}.z ELSE ${NAN} END`;
  return `(WITH ${ctes.join(', ')} SELECT ${checked(`${valid} AND coupon>=0 AND price>0 AND redeem>0`, ans)} FROM fin_s6, fin_d, fin_z${STEPS})`;
}

function accrint(inputs) {
  const ctes = [
    `fin_in AS (SELECT ${inputs.join(', ')})`,
    `fin_s0 AS (SELECT *, CAST(12/nullif(freq,0) AS INTEGER) AS months_step, issue AS st FROM fin_in)`,
    `fin_s1 AS (SELECT *, CAST(${sub('fcoup', shifted('fcoup', '-1'))} AS DOUBLE) AS e1 FROM fin_s0)`,
    `fin_p AS (SELECT *, ${shifted('fcoup', 'k-1')} AS qa, ${shifted('fcoup', 'k')} AS qb FROM (SELECT *, UNNEST(range(${reach('fcoup', 'st')}-1, ${reach('fcoup', 'dt')}+3)) AS k FROM fin_s1))`,
    `fin_sum AS (SELECT SUM(CASE WHEN least(dt,qb)<=greatest(st,qa) THEN 0.0 WHEN qa>=st AND qb<=dt THEN 1.0 ELSE ${span('greatest(st,qa)', 'least(dt,qb)')}/(CASE WHEN basis=1 THEN e1 ELSE ${normal('qa', 'qb')} END) END) AS part FROM fin_p)`,
  ];
  return `(WITH ${ctes.join(', ')} SELECT ${checked(`${validBond} AND dt>issue AND rate>0 AND par>0`, 'par*rate/freq*fin_sum.part')} FROM fin_s1, fin_sum)`;
}

function oddf(name, inputs) {
  const ctes = [
    `fin_in AS (SELECT ${inputs.join(', ')})`,
    `fin_s0 AS (SELECT *, CAST(12/nullif(freq,0) AS INTEGER) AS months_step, 100.0*rate/freq AS cp, ${idiv(monthsBetween('fcoup', 'mat'), 'CAST(12/nullif(freq,0) AS INTEGER)')} AS m FROM fin_in)`,
    `fin_p AS (SELECT *, ${shifted('fcoup', 'k-1')} AS qa, ${shifted('fcoup', 'k')} AS qb FROM (SELECT *, UNNEST(range(${reach('fcoup', 'issue')}-1, 1)) AS k FROM fin_s0))`,
    `fin_odd AS (SELECT * FROM fin_p WHERE qb > issue)`,
    `fin_agg AS (SELECT
      SUM(CASE WHEN qa>=issue THEN 1.0 ELSE ${span('greatest(issue,qa)', 'qb')}/${normal('qa', 'qb')} END) AS dc,
      SUM(${span('greatest(issue,qa)', 'least(dt,qb)')}/${normal('qa', 'qb')}) AS acc,
      MAX(CASE WHEN qa<=dt AND dt<qb THEN qa END) AS sqa,
      MAX(CASE WHEN qa<=dt AND dt<qb THEN qb END) AS sqb,
      CAST(COUNT(CASE WHEN qa>dt THEN 1 END) AS DOUBLE) AS nq FROM fin_odd)`,
    `fin_s1 AS (SELECT fin_s0.*, fin_agg.dc, fin_agg.acc, fin_agg.nq + ${span('dt', 'fin_agg.sqb')}/${normal('fin_agg.sqa', 'fin_agg.sqb')} AS lead FROM fin_s0, fin_agg)`,
    `fin_k AS (SELECT *, UNNEST(range(CAST(1 AS BIGINT), GREATEST(CAST(m AS BIGINT)+1, 1))) AS k FROM fin_s1)`,
  ];
  const valid = `${validBond} AND mat>fcoup AND fcoup>dt AND dt>issue AND rate>=0 AND redeem>0`;
  const priceOf = (zAgg, zRow) => `(MAX(redeem)/pow(1.0+${zAgg}/MAX(freq), MAX(m)+MAX(lead)) + MAX(cp)*MAX(dc)/pow(1.0+${zAgg}/MAX(freq), MAX(lead)) + COALESCE(SUM(CASE WHEN k<=m THEN cp/pow(1.0+${zRow}/freq, k+lead) ELSE 0.0 END), 0.0) - MAX(cp)*MAX(acc))`;
  if (name === 'ODDFPRICE') {
    ctes.push(`fin_pv AS (SELECT ${priceOf('MAX(yld)', 'yld')} AS pv FROM fin_k)`);
    return `(WITH ${ctes.join(', ')} SELECT ${checked(`${valid} AND yld>=0`, 'fin_pv.pv')} FROM fin_s1, fin_pv)`;
  }
  // ODDFYIELD: 12 unrolled Newton steps with finite-difference derivative.
  const h = '1e-7';
  ctes.push(`fin_z0 AS (SELECT 0.1 AS z, 1e308 AS delta)`);
  const STEPS = 12;
  for (let i = 0; i < STEPS; i++) {
    ctes.push(`fin_z${i + 1} AS (
      SELECT CASE WHEN delta <= 1e-12*(1.0+abs(z)) THEN z
        WHEN z - err/nullif(drv,0.0) <= -freq THEN (z - freq)/2.0
        ELSE z - err/nullif(drv,0.0) END AS z,
        CASE WHEN delta <= 1e-12*(1.0+abs(z)) THEN delta
        WHEN z - err/nullif(drv,0.0) <= -freq THEN 1e308
        ELSE abs(err/nullif(drv,0.0)) END AS delta
      FROM (
        SELECT MAX(z) AS z, MAX(delta) AS delta, MAX(freq) AS freq,
          ${priceOf('MAX(z)', 'z')} - MAX(price) AS err,
          (${priceOf(`(MAX(z)+${h})`, `(z+${h})`)} - ${priceOf('MAX(z)', 'z')}) / ${h} AS drv
        FROM fin_k CROSS JOIN fin_z${i}
      ))`);
  }
  const ans = `CASE WHEN fin_z${STEPS}.delta <= 1e-12*(1.0+abs(fin_z${STEPS}.z)) AND abs(fin_z${STEPS}.z) < 1e308 THEN fin_z${STEPS}.z ELSE ${NAN} END`;
  return `(WITH ${ctes.join(', ')} SELECT ${checked(`${valid} AND price>0`, ans)} FROM fin_s1, fin_z${STEPS})`;
}

function oddl(name, inputs) {
  const ctes = [
    `fin_in AS (SELECT ${inputs.join(', ')})`,
    `fin_s0 AS (SELECT *, CAST(12/nullif(freq,0) AS INTEGER) AS months_step, 100.0*rate/freq AS cp FROM fin_in)`,
    `fin_p AS (SELECT *, ${shifted('lcoup', 'k-1')} AS qa, ${shifted('lcoup', 'k')} AS qb FROM (SELECT *, UNNEST(range(CAST(1 AS BIGINT), ${reach('lcoup', 'mat')}+3)) AS k FROM fin_s0))`,
    `fin_odd AS (SELECT * FROM fin_p WHERE qa < mat)`,
    `fin_agg AS (SELECT
      SUM(${span('qa', 'least(mat,qb)')}/${normalL('qa', 'qb')}) AS dc,
      SUM(${span('qa', 'least(dt,qb)')}/${normalL('qa', 'qb')}) AS acc,
      SUM(${span('greatest(dt,qa)', 'least(mat,qb)')}/${normalL('qa', 'qb')}) AS dsc FROM fin_odd)`,
  ];
  const valid = `${validBond} AND mat>dt AND dt>lcoup AND rate>=0 AND redeem>0`;
  if (name === 'ODDLPRICE') return `(WITH ${ctes.join(', ')} SELECT ${checked(`${valid} AND yld>=0`, '(redeem+dc*cp)/(1.0+dsc*yld/freq)-acc*cp')} FROM fin_s0, fin_agg)`;
  return `(WITH ${ctes.join(', ')} SELECT ${checked(`${valid} AND price>0`, '((redeem+dc*cp)/(price+acc*cp)-1.0)*freq/dsc')} FROM fin_s0, fin_agg)`;
}

export const LIFT_DF_FINANCIAL = ['dax_duration', 'dax_mduration', 'dax_price'];

export function liftDatafusionFinancial(fn, args, nodes, src, rid, alias, addCte) {
  const name = fn.slice(4).toUpperCase();
  const ids = financialArgs[name].split(' ').map(s => s.split('=')[0]);
  const inputs = args.map((sql, i) => `${financialDates.has(ids[i]) ? dateArg(sql, nodes?.[i]?.t) : `CAST(${sql} AS DOUBLE)`} AS ${ids[i]}`);
  const couponDate = n => `(CASE WHEN mat=${lastDay('mat')} THEN ${lastDay(`CAST(mat-${months(`CAST((${n})*months_step AS INTEGER)`)} AS DATE)`)} ELSE CAST(mat-${months(`CAST((${n})*months_step AS INTEGER)`)} AS DATE) END)`;
  const s = Array.from({ length: 9 }, () => alias('bf'));
  addCte({ name: s[0], sql: `SELECT ${rid}, ${inputs.join(', ')} FROM ${src}` });
  addCte({ name: s[1], sql: `SELECT *, CAST(12/nullif(freq,0) AS INTEGER) AS months_step FROM ${s[0]}` });
  addCte({ name: s[2], sql: `SELECT *, ${idiv(monthsBetween('dt', 'mat'), 'nullif(months_step,0)')} AS approx FROM ${s[1]}` });
  addCte({ name: s[3], sql: `SELECT *, approx + CASE WHEN ${couponDate('approx')} > dt THEN 1 ELSE 0 END AS nc FROM ${s[2]}` });
  addCte({ name: s[4], sql: `SELECT *, ${couponDate('nc')} AS prevdt, ${couponDate('nc-1')} AS nextdt FROM ${s[3]}` });
  addCte({ name: s[5], sql: `SELECT *, CASE WHEN basis=1 THEN CAST(${sub('nextdt', 'prevdt')} AS DOUBLE) WHEN basis=3 THEN 365.0/freq ELSE 360.0/freq END AS period_days, ${days('prevdt', 'dt')} AS elapsed FROM ${s[4]}` });
  addCte({ name: s[6], sql: `SELECT *, CASE WHEN basis IN (0,4) THEN period_days-elapsed ELSE CAST(${sub('nextdt', 'dt')} AS DOUBLE) END AS left_days FROM ${s[5]}` });
  addCte({ name: s[7], sql: `SELECT *, 100.0*coupon/freq AS cp, left_days/period_days AS w FROM ${s[6]}` });
  const cash = name.endsWith('DURATION') ? '(cp+CASE WHEN k=nc-1 THEN 100.0 ELSE 0.0 END)' : '(cp+CASE WHEN k=nc-1 THEN redeem ELSE 0.0 END)';
  const disc = z => `${cash}/pow(1.0+${z}/freq, k+w)`;
  addCte({ name: s[8], sql: `SELECT *, UNNEST(range(CAST(0 AS BIGINT), GREATEST(COALESCE(CAST(nc AS BIGINT), 1), 1))) AS k FROM ${s[7]}` });
  const agg = alias('bf'), res = alias('bf');
  if (name === 'DURATION' || name === 'MDURATION') {
    addCte({ name: agg, sql: `SELECT ${rid}, SUM(${disc('yld')}) AS pv, SUM((k+w)*${disc('yld')}) AS wpv FROM ${s[8]} GROUP BY ${rid}` });
    const expr = `a.wpv/(a.pv*b.freq)${name === 'MDURATION' ? '/(1.0+b.yld/b.freq)' : ''}`;
    addCte({ name: res, sql: `SELECT b.${rid}, ${checked(`b.mat>b.dt AND b.basis IN (0,1,2,3,4) AND b.freq IN (1,2,4) AND b.coupon>=0 AND b.yld>=0`, expr)} AS val FROM ${s[7]} AS b LEFT JOIN ${agg} AS a ON b.${rid} = a.${rid}` });
  } else {
    addCte({ name: agg, sql: `SELECT ${rid}, SUM(${disc('yld')}) AS pv FROM ${s[8]} GROUP BY ${rid}` });
    addCte({ name: res, sql: `SELECT b.${rid}, ${checked(`b.mat>b.dt AND b.basis IN (0,1,2,3,4) AND b.freq IN (1,2,4) AND b.coupon>=0 AND b.yld>=0 AND b.redeem>0`, `(CASE WHEN b.nc=1 THEN (b.redeem+b.cp)/(1.0+b.w*b.yld/b.freq) ELSE a.pv END)-b.cp*b.elapsed/b.period_days`)} AS val FROM ${s[7]} AS b LEFT JOIN ${agg} AS a ON b.${rid} = a.${rid}` });
  }
  return { cte: res, col: 'val', recursive: false };
}

export function datafusionFinancialSQL(fn, args, nodes = []) {
  if (!fn.startsWith('dax_')) return null;
  const name = fn.slice(4).toUpperCase();
  if (!DATAFUSION_EXTRA_FINANCIAL.has(name)) return null;
  if (name === 'COUPDAYBS' || name === 'COUPDAYSNC') return coupdaybs(name, args, nodes);
  const spec = financialArgs[name];
  const ids = spec.split(' ').map(s => s.split('=')[0]);
  const inputs = args.map((sql, i) => `${financialDates.has(ids[i]) ? dateArg(sql, nodes[i]?.t) : `CAST(${sql} AS DOUBLE)`} AS ${ids[i]}`);
  if (name === 'VDB') return vdb(inputs);
  if (['PRICE', 'YIELD', 'DURATION', 'MDURATION'].includes(name)) return bond(name, inputs);
  if (name === 'ACCRINT') return accrint(inputs);
  if (name === 'ODDFPRICE' || name === 'ODDFYIELD') return oddf(name, inputs);
  if (name === 'ODDLPRICE' || name === 'ODDLYIELD') return oddl(name, inputs);
  return null;
}
