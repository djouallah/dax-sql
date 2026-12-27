import { financialArgs, financialDates } from '../functions/financial.js';

const truncNum = x => (D.spark ? `CAST(CAST(${x} AS BIGINT) AS DOUBLE)` : `trunc(${x})`);
const bigint = x => (D.spark ? `CAST(${x} AS BIGINT)` : `CAST(trunc(${x}) AS BIGINT)`);
const sequence = (end, start = '0') => (D.spark
  ? `CASE WHEN ${bigint(end)} > ${bigint(start)} THEN SEQUENCE(${bigint(start)}, ${bigint(end)} - 1) ELSE CAST(ARRAY() AS ARRAY<BIGINT>) END`
  : `range(${bigint(start)}, ${bigint(end)})`);
const sum = (list, expr, v = 'k') => D.sum(list, `${v}: ${expr}`);
const annuity = (r, n) => `(CASE WHEN ${r} = 0 THEN ${n}
  WHEN abs(${r}) * greatest(1,abs(${n})) < 1e-5 THEN ${n}*(1+(${n}-1)*${r}/2*(1+(${n}-2)*${r}/3))
  ELSE (pow(1+${r},${n})-1)/nullif(${r},0) END)`;
// Arguments a function has no answer for: NaN, which the plan reads as DAX's error (IFERROR
// catches it); a date has no NaN, so a coupon date's is the error itself.
const nanVal = () => (D.spark ? "CAST('NaN' AS DOUBLE)" : "'NaN'::DOUBLE");
const checked = (name, valid, expr) => `CASE WHEN ${valid} THEN ${expr} ELSE ${['COUPPCD', 'COUPNCD'].includes(name)
  ? (D.dateError ? D.dateError(name, valid) : `error('${name}: invalid financial arguments')`) : nanVal()} END`;
const NAN = "'NaN'::DOUBLE";

// The date arithmetic and the lists, as the engine writes them (financialSQL's o.dates): DuckDB's,
// or Polars' (a date less a date is a duration there, no to_months, no //, no date_diff of months;
// its list functions array_*, a struct a literal). A list function's lambda is `v: body`.
const DUCK_DATES = {
  sub: (a, b) => `${a}-${b}`, year: 'INTERVAL 1 YEAR', months: n => `to_months(${n})`,
  monthsBetween: (a, b) => `date_diff('month',${a},${b})`, idiv: (a, b) => `${a}//${b}`, days: n => n,
  feb29: y => `make_date(${y},2,29)`,
  yearOf: d => `year(${d})`, monthOf: d => `month(${d})`, dayOf: d => `day(${d})`, lastDay: d => `last_day(${d})`,
  map: (l, f, sep = ' ') => `list_transform(${l},${sep}lambda ${f})`, filter: (l, f) => `list_filter(${l}, lambda ${f})`,
  sum: (l, f) => `list_sum(list_transform(${l}, lambda ${f}))`, min: (l, f) => `list_min(list_transform(${l}, lambda ${f}))`,
  len: l => `len(${l})`, pair: (a, b) => `struct_pack(a := ${a}, b := ${b})`,
  // A cash flow (dax_cashflow) as JSON, the table's joined by commas read back as a list.
  flow: (amount, dt) => `CAST(to_json(struct_pack(amount := CAST(${amount} AS DOUBLE), dt := ${dt})) AS VARCHAR)`,
  flows: f => `CAST('[' || ${f} || ']' AS JSON)::STRUCT(amount DOUBLE, dt DATE)[]`, year365: '365.0',
};
export const POLARS_DATES = {
  sub: (a, b) => `(CAST(CAST(${a} AS DATE) AS BIGINT)-CAST(CAST(${b} AS DATE) AS BIGINT))`, year: "INTERVAL '1 year'",
  months: n => `((${n})*INTERVAL '1 month')`,
  monthsBetween: (a, b) => `((year(${b})-year(${a}))*12+month(${b})-month(${a}))`, idiv: (a, b) => `DIV(${a},${b})`,
  days: n => `${n}*INTERVAL '1 day'`,
  // (The day before March 1: a guard before it is no guard to Polars, which computes
  // make_date(2007,2,29) for the rows it excludes too, and fails: pola-rs/polars#31178.)
  feb29: y => `(make_date(${y},3,1)-INTERVAL '1 day')`,
  yearOf: d => `year(${d})`, monthOf: d => `month(${d})`, dayOf: d => `day(${d})`, lastDay: d => `last_day(${d})`,
  // (No array_min, pola-rs/polars#31416: array_lower is the least element. An empty list's sum is 0.)
  map: (l, f, sep = ' ') => `array_transform(${l},${sep}lambda ${f})`, filter: (l, f) => `array_filter(${l}, lambda ${f})`,
  sum: (l, f) => `array_sum(array_transform(${l}, lambda ${f}))`, min: (l, f) => `array_lower(array_transform(${l}, lambda ${f}))`,
  len: l => `cardinality(${l})`, pair: (a, b) => `{'a': ${a}, 'b': ${b}}`, idx: (a, i) => `array_get(${a}, ${i})`,
  // (A cash flow as `amount|date`, its double's text exact: Polars SQL reads no JSON.)
  flow: (amount, dt) => `(COALESCE(CAST(CAST(${amount} AS DOUBLE) AS TEXT), '') || '|' || COALESCE(CAST(${dt} AS TEXT), ''))`,
  flows: f => `array_transform(string_to_array(${f}, ','), lambda f: {'amount': CAST(NULLIF(split_part(f, '|', 1), '') AS DOUBLE), 'dt': CAST(NULLIF(split_part(f, '|', 2), '') AS DATE)})`,
  // (A whole number over 365.0 is a DECIMAL of 6 places there, 152 / 365.0 = 0.416438: pola-rs/polars#31418.)
  year365: 'CAST(365 AS DOUBLE)', noLateral: true,
};
export const SPARK_DATES = {
  sub: (a, b) => `CAST(DATEDIFF(CAST(${a} AS DATE), CAST(${b} AS DATE)) AS BIGINT)`, year: 'INTERVAL 1 YEAR',
  months: n => `MAKE_YM_INTERVAL(0, CAST(${n} AS INT))`,
  monthsBetween: (a, b) => `CAST((YEAR(${b})-YEAR(${a}))*12+MONTH(${b})-MONTH(${a}) AS BIGINT)`,
  idiv: (a, b) => `(CAST(${a} AS BIGINT) DIV NULLIF(CAST(${b} AS BIGINT), 0L))`,
  days: n => `MAKE_DT_INTERVAL(CAST(${n} AS INT))`,
  feb29: y => `DATE_SUB(MAKE_DATE(CAST(${y} AS INT),3,1), 1)`,
  yearOf: d => `CAST(YEAR(${d}) AS BIGINT)`, monthOf: d => `CAST(MONTH(${d}) AS BIGINT)`, dayOf: d => `CAST(DAY(${d}) AS BIGINT)`, lastDay: d => `LAST_DAY(${d})`,
  map: (l, f) => { const i = f.indexOf(':'); return `TRANSFORM(${l}, ${f.slice(0, i).trim()} -> ${f.slice(i + 1).trim()})`; },
  filter: (l, f) => { const i = f.indexOf(':'); return `FILTER(${l}, ${f.slice(0, i).trim()} -> ${f.slice(i + 1).trim()})`; },
  sum: (l, f) => { const i = f.indexOf(':'); return `AGGREGATE(TRANSFORM(${l}, ${f.slice(0, i).trim()} -> CAST(${f.slice(i + 1).trim()} AS DOUBLE)), CAST(0 AS DOUBLE), (dax_acc, dax_v) -> dax_acc + dax_v)`; },
  min: (l, f) => { const i = f.indexOf(':'); return `ARRAY_MIN(TRANSFORM(${l}, ${f.slice(0, i).trim()} -> ${f.slice(i + 1).trim()}))`; },
  len: l => `CAST(SIZE(${l}) AS BIGINT)`, pair: (a, b) => `NAMED_STRUCT('a', ${a}, 'b', ${b})`, idx: (a, i) => `TRY_ELEMENT_AT(${a}, CAST(${i} AS INT))`,
  flow: (amount, dt) => `CONCAT(COALESCE(CAST(CAST(${amount} AS DOUBLE) AS STRING), ''), '|', COALESCE(CAST(${dt} AS STRING), ''))`,
  flows: f => `TRANSFORM(SPLIT(${f}, ','), f -> NAMED_STRUCT('amount', TRY_CAST(NULLIF(SPLIT_PART(f, '|', 1), '') AS DOUBLE), 'dt', TRY_CAST(NULLIF(SPLIT_PART(f, '|', 2), '') AS DATE)))`,
  dateError: (name, valid) => `CAST(CAST(CASE WHEN NOT (${valid}) THEN CONCAT('${name}: invalid financial arguments', LEFT(CAST(SPARK_PARTITION_ID() AS STRING), 0)) END AS BIGINT) AS DATE)`,
  year365: 'CAST(365 AS DOUBLE)', noLateral: true, spark: true,
};
let D = DUCK_DATES;

export const LIFT_FINANCIAL = new Set([
  'dax_vdb', 'dax_coupdaybs', 'dax_price', 'dax_yield', 'dax_duration', 'dax_mduration',
  'dax_accrint', 'dax_oddfprice', 'dax_oddfyield', 'dax_oddlprice', 'dax_oddlyield',
  'dax_rate', 'dax_amorlinc',
]);

// Each stage can refer to the columns named by its predecessor. In particular, expensive
// input expressions (and expressions reading an outer row) appear only once.
function bind(inputs, stages, body, inline = false, lift = null) {
  if (lift) {
    const { src, rid, alias, addCte } = lift;
    const hint = D.spark ? '/*+ COALESCE(1) */ ' : '';
    let prev = alias('fin');
    addCte({ name: prev, sql: `SELECT ${hint}${rid}, ${inputs.join(', ')} FROM ${src}` });
    for (const s of stages) {
      const next = alias('fin');
      addCte({ name: next, sql: `SELECT ${hint}*, ${s} FROM ${prev}` });
      prev = next;
    }
    const res = alias('fin');
    if (body && typeof body === 'object' && body.recursive && !D.spark) {
      // Newton's steps of every row at once, each row's by its number.
      const { name, valid, guess, value, derivative, floor, failure, result = 'z', wrap = e => e } = body;
      const root = alias('fin'), last = alias('fin'), step = `(z-(${value})/nullif(${derivative},0e0))`;
      addCte({ name: `${root}(i, ${rid}, z, delta)`, sql: `SELECT CAST(0 AS BIGINT), ${rid}, CAST(CASE WHEN ${valid} THEN ${guess} END AS DOUBLE), CAST(1e308 AS DOUBLE) FROM ${prev}
        UNION ALL SELECT i+1, fin_r.${rid}, CASE WHEN ${step} <= ${floor} THEN (z+(${floor}))/2e0 ELSE ${step} END, CASE WHEN ${step} <= ${floor} THEN CAST(1e308 AS DOUBLE) ELSE abs(${step}-z) END
        FROM ${root} AS fin_r JOIN ${prev} AS fin_p ON fin_r.${rid} = fin_p.${rid} WHERE i<100 AND delta>1e-12*(1+abs(z)) AND z IS NOT NULL AND abs(z) < 1e308` });
      addCte({ name: last, sql: `SELECT ${rid}, z, delta FROM (SELECT *, ROW_NUMBER() OVER (PARTITION BY ${rid} ORDER BY i DESC) AS rn FROM ${root}) AS fin_n WHERE rn = 1` });
      const ans = `CASE WHEN delta<=1e-12*(1+abs(z)) AND z IS NOT NULL AND abs(z) < 1e308 THEN ${result} ELSE ${failure} END`;
      addCte({ name: res, sql: `SELECT fin_p.${rid}, ${checked(name, valid, wrap(ans))} AS val FROM ${prev} AS fin_p JOIN ${last} AS fin_l ON fin_p.${rid} = fin_l.${rid}` });
      return { cte: res, col: 'val', recursive: true };
    }
    if (body && typeof body === 'object' && body.recursive) {
      const { name, valid, guess, value, derivative, floor, failure, result = 'z', wrap = e => e } = body;
      const valZ = value.replace(/\bz\b/g, 'dax_st.z'), drvZ = derivative.replace(/\bz\b/g, 'dax_st.z');
      const step = `(dax_st.z-(${valZ})/nullif(${drvZ},0.0e0))`;
      const fail = failure === NAN ? nanVal() : failure;
      const solveExpr = `AGGREGATE(SEQUENCE(1, 100), NAMED_STRUCT('z', CAST(CASE WHEN ${valid} THEN ${guess} END AS DOUBLE), 'delta', CAST(1e308 AS DOUBLE)), (dax_st, dax_i) -> CASE WHEN dax_st.delta<=1e-12*(1.0e0+abs(dax_st.z)) OR dax_st.z IS NULL OR NOT (abs(dax_st.z) < 1e308) THEN dax_st ELSE NAMED_STRUCT('z', CASE WHEN ${step} <= ${floor} THEN (dax_st.z+(${floor}))/2.0e0 ELSE ${step} END, 'delta', CASE WHEN ${step} <= ${floor} THEN CAST(1e308 AS DOUBLE) ELSE abs(${step}-dax_st.z) END) END)`;
      const ans = `CASE WHEN fin_a.delta<=1e-12*(1.0e0+abs(fin_a.z)) AND fin_a.z IS NOT NULL AND abs(fin_a.z) < 1e308 THEN ${result.replace(/\bz\b/g, 'fin_a.z')} ELSE ${fail} END`;
      const solved = alias('fin');
      addCte({ name: solved, sql: `SELECT *, ${solveExpr} AS fin_a FROM ${prev}` });
      addCte({ name: res, sql: `SELECT ${rid}, ${checked(name, valid, wrap(ans))} AS val FROM ${solved}` });
    } else {
      addCte({ name: res, sql: `SELECT ${rid}, ${body} AS val FROM ${prev}` });
    }
    return { cte: res, col: 'val', recursive: false };
  }
  if (inline) {
    if (body && typeof body === 'object' && body.recursive) return stagedRecursive(inputs, stages, body);
    if (D.spark && stages.length && !inputs.some(s => /\b_c\d+\b/.test(s))) {
      const ctes = [`fin_in AS (SELECT /*+ COALESCE(1) */ ${inputs.join(', ')})`];
      let prev = 'fin_in';
      for (const [i, s] of stages.entries()) { ctes.push(`fin_s${i} AS (SELECT /*+ COALESCE(1) */ *, ${s} FROM ${prev})`); prev = `fin_s${i}`; }
      return `(WITH ${ctes.join(', ')} SELECT ${body} FROM ${prev})`;
    }
    return inlined(inputs, stages, body);
  }
  let from = `(SELECT ${inputs.join(', ')}) AS fin_input`;
  for (const [i, stage] of stages.entries()) from += ` CROSS JOIN LATERAL (SELECT ${stage}) AS fin_s${i}`;
  return `(SELECT ${body} FROM ${from})`;
}

// A call that is not lifted: uncorrelated CTE staging with a recursive solver CTE (Polars) or Spark AGGREGATE loop (Spark SQL).
function stagedRecursive(inputs, stages, { name, valid, guess, value, derivative, floor, failure, result = 'z', wrap = e => e }) {
  const ctes = [`fin_in AS (SELECT ${inputs.join(', ')})`];
  let prev = 'fin_in';
  for (const [i, s] of stages.entries()) { ctes.push(`fin_s${i} AS (SELECT *, ${s} FROM ${prev})`); prev = `fin_s${i}`; }
  if (D.spark) {
    const valZ = value.replace(/\bz\b/g, 'dax_st.z'), drvZ = derivative.replace(/\bz\b/g, 'dax_st.z');
    const step = `(dax_st.z-(${valZ})/nullif(${drvZ},0.0e0))`;
    const fail = failure === NAN ? nanVal() : failure;
    const solveExpr = `AGGREGATE(SEQUENCE(1, 100), NAMED_STRUCT('z', CAST(CASE WHEN ${valid} THEN ${guess} END AS DOUBLE), 'delta', CAST(1e308 AS DOUBLE)), (dax_st, dax_i) -> CASE WHEN dax_st.delta<=1e-12*(1.0e0+abs(dax_st.z)) OR dax_st.z IS NULL OR NOT (abs(dax_st.z) < 1e308) THEN dax_st ELSE NAMED_STRUCT('z', CASE WHEN ${step} <= ${floor} THEN (dax_st.z+(${floor}))/2.0e0 ELSE ${step} END, 'delta', CASE WHEN ${step} <= ${floor} THEN CAST(1e308 AS DOUBLE) ELSE abs(${step}-dax_st.z) END) END)`;
    const ans = `CASE WHEN fin_a.delta<=1e-12*(1.0e0+abs(fin_a.z)) AND fin_a.z IS NOT NULL AND abs(fin_a.z) < 1e308 THEN ${result.replace(/\bz\b/g, 'fin_a.z')} ELSE ${fail} END`;
    return `(WITH ${ctes.join(', ')} SELECT ${checked(name, valid, wrap(ans))} FROM (SELECT *, ${solveExpr} AS fin_a FROM ${prev}) AS fin_r)`;
  }
  const step = `(z-(${value})/nullif(${derivative},0e0))`;
  const fin = '(z IS NOT NULL AND abs(z) < 1e308)';
  ctes.push(`fin_root(i, z, delta) AS (
    SELECT CAST(0 AS BIGINT), CAST(CASE WHEN ${valid} THEN ${guess} END AS DOUBLE), CAST(1e308 AS DOUBLE) FROM ${prev}
    UNION ALL SELECT i+1, CASE WHEN ${step} <= ${floor} THEN (z+(${floor}))/2e0 ELSE ${step} END,
      CASE WHEN ${step} <= ${floor} THEN CAST(1e308 AS DOUBLE) ELSE abs(${step}-z) END
    FROM fin_root, ${prev} WHERE i<100 AND delta>1e-12*(1+abs(z)) AND ${fin})`);
  const ans = `CASE WHEN fin_a.delta<=1e-12*(1+abs(fin_a.z)) AND (fin_a.z IS NOT NULL AND abs(fin_a.z) < 1e308) THEN ${result.replace(/\bz\b/g, 'fin_a.z')} ELSE ${failure} END`;
  return `(WITH RECURSIVE ${ctes.join(', ')} SELECT ${checked(name, valid, wrap(ans))} FROM ${prev} CROSS JOIN (SELECT z, delta FROM fin_root ORDER BY i DESC LIMIT 1) AS fin_a)`;
}

// AMORDEGRC with no LATERAL (Polars: WITH RECURSIVE; Spark SQL: AGGREGATE loop).
function amordegrcNoLateral(args, nodes) {
  const ids = financialArgs.AMORDEGRC.split(' ').map(s => s.split('=')[0]);
  const perSql = `CAST(${args[4]} AS DOUBLE)`;
  const nonPer = args.map((sql, i) => (i === 4 ? null : `${financialDates.has(ids[i]) ? dateArg(sql, nodes[i]?.t) : `CAST(${sql} AS DOUBLE)`} AS ${ids[i]}`)).filter(Boolean);
  const validBase = 'basis IN (0,1,3,4) AND rate>0 AND cost>=0 AND salvage>=0 AND fper>=bought AND 1/nullif(rate,0)>2';
  const r0 = x => `floor((${x}) + 0.5e0)`;
  if (D.spark) {
    const p = `CAST(${perSql} AS BIGINT)`;
    const ctes = [
      `fin_in AS (SELECT ${nonPer.join(', ')})`,
      `fin_s0 AS (SELECT *, ${yearFraction('bought', 'fper')} AS yf, rate*CASE WHEN 1/nullif(rate,0)<=4 THEN 1.5e0 WHEN 1/nullif(rate,0)<=6 THEN 2e0 ELSE 2.5e0 END AS rr, CAST(ceil(1/nullif(rate,0)-1e-9)-2 AS BIGINT) AS h FROM fin_in)`,
      `fin_s1 AS (SELECT *, ${r0('yf*rr*cost')} AS first_dep FROM fin_s0)`,
    ];
    const nd = `CASE WHEN dax_s.book<salvage THEN 0.0e0 WHEN dax_n=h THEN ${r0('dax_s.book*0.5e0')} WHEN dax_n=h+1 THEN dax_s.half ELSE ${r0('rr*dax_s.book')} END`;
    const loop = `AGGREGATE(CASE WHEN ${validBase} AND h >= 0 THEN SEQUENCE(1, CAST(LEAST(h+1, 100) AS INT)) ELSE CAST(ARRAY() AS ARRAY<INT>) END, NAMED_STRUCT('book', CAST(cost-first_dep AS DOUBLE), 'half', CAST(NULL AS DOUBLE), 'deps', ARRAY(CAST(first_dep AS DOUBLE))), (dax_s, dax_n) -> NAMED_STRUCT('book', dax_s.book - (${nd}), 'half', CASE WHEN dax_n=h THEN ${r0('dax_s.book*0.5e0')} ELSE dax_s.half END, 'deps', CONCAT(dax_s.deps, ARRAY(CAST(${nd} AS DOUBLE))))).deps`;
    const arr = `(WITH ${ctes.join(', ')} SELECT ${loop} FROM fin_s1)`;
    const hExpr = `(WITH ${ctes.slice(0, 2).join(', ')} SELECT CASE WHEN ${validBase} THEN h ELSE CAST(-2 AS BIGINT) END FROM fin_s0)`;
    return `(CASE WHEN (${perSql}) < 0 OR (${hExpr}) < -1 THEN ${nanVal()} WHEN ${p} > (${hExpr}) + 1 THEN 0.0e0 ELSE TRY_ELEMENT_AT(${arr}, CAST(${p} + 1 AS INT)) END)`;
  }
  const ctes = [
    `fin_in AS (SELECT ${nonPer.join(', ')})`,
    `fin_s0 AS (SELECT *, ${yearFraction('bought', 'fper')} AS yf, rate*CASE WHEN 1/rate<=4 THEN 1.5e0 WHEN 1/rate<=6 THEN 2e0 ELSE 2.5e0 END AS rr, CAST(ceil(1/rate-1e-9)-2 AS BIGINT) AS h FROM fin_in)`,
    `fin_s1 AS (SELECT *, ${r0('yf*rr*cost')} AS first_dep FROM fin_s0)`,
    `fin_amor(n, book, dep, half) AS (
      SELECT CAST(0 AS BIGINT), CAST(cost-first_dep AS DOUBLE), CAST(first_dep AS DOUBLE), CAST(NULL AS DOUBLE) FROM fin_s1
      UNION ALL SELECT n+1,
        book - CASE WHEN book<salvage THEN 0e0 WHEN n+1=h THEN ${r0('book*0.5e0')} WHEN n+1=h+1 THEN half ELSE ${r0('rr*book')} END,
        CASE WHEN book<salvage THEN 0e0 WHEN n+1=h THEN ${r0('book*0.5e0')} WHEN n+1=h+1 THEN half ELSE ${r0('rr*book')} END,
        CASE WHEN n+1=h THEN ${r0('book*0.5e0')} ELSE half END
      FROM fin_amor, fin_s1 WHERE n < GREATEST(h+1, 0) AND ${validBase} AND n < 100)`,
  ];
  const arr = `(WITH RECURSIVE ${ctes.join(', ')} SELECT array_agg(dep ORDER BY n) FROM fin_amor)`;
  const hExpr = `(WITH ${ctes.slice(0, 2).join(', ')} SELECT CASE WHEN ${validBase} THEN h ELSE CAST(-2 AS BIGINT) END FROM fin_s0)`;
  const p = `CAST(trunc(${perSql}) AS BIGINT)`;
  return `(CASE WHEN (${perSql}) < 0 OR (${hExpr}) < -1 THEN ${NAN} WHEN ${p} > (${hExpr}) + 1 THEN 0e0 ELSE ${D.idx(arr, `${p} + 1`)} END)`;
}

// An engine with no LATERAL (Polars, DataFusion): each name written where it is read, its
// definition in its place (the functions of no list, no recursion, no date: INLINE_FINANCIAL).
function inlined(inputs, stages, body) {
  const defs = new Map();
  const put = s => {
    // A stage's items, at the commas outside parentheses: `expr AS name`.
    let depth = 0, from = 0;
    const items = [];
    for (let i = 0; i <= s.length; i++) {
      const ch = s[i];
      if (ch === '(') depth++;
      else if (ch === ')') depth--;
      else if ((ch === ',' && depth === 0) || i === s.length) { items.push(s.slice(from, i)); from = i + 1; }
    }
    for (const item of items) {
      const m = /^([\s\S]*)\sAS\s+(\w+)\s*$/.exec(item);
      const val = expand(m[1].trim());
      let wrapped = val.startsWith('(') && val.endsWith(')');
      if (wrapped) {
        let d = 0;
        for (let i = 0; i < val.length - 1; i++) { if (val[i] === '(') d++; else if (val[i] === ')') d--; if (d === 0) { wrapped = false; break; } }
      }
      defs.set(m[2], wrapped ? val : `(${val})`);
    }
  };
  const expand = e => e.replace(/'[^']*'|\b[A-Za-z_]\w*\b/g, w => (defs.has(w) ? defs.get(w) : w));
  for (const s of [...inputs, ...stages]) put(s);
  return `(${expand(body)})`;
}
// The functions of no list lambdas whose dates DataFusion computes too (DATAFUSION_DATES).
export const DATED_SIMPLE_FINANCIAL = new Set(['DISC', 'INTRATE', 'RECEIVED', 'PRICEDISC', 'YIELDDISC', 'TBILLPRICE', 'TBILLYIELD', 'TBILLEQ',
  'ACCRINTM', 'COUPDAYS', 'COUPDAYSNC', 'COUPNCD', 'COUPPCD', 'COUPNUM', 'AMORLINC', 'AMORDEGRC', 'PRICEMAT', 'YIELDMAT', 'RATE']);
// The functions whose dates, lists, or uncorrelated solvers Polars computes too (POLARS_DATES).
export const DATED_FINANCIAL = new Set([...DATED_SIMPLE_FINANCIAL, 'COUPDAYBS', 'YIELD', 'ODDFYIELD',
  'VDB', 'PRICE', 'DURATION', 'MDURATION', 'ACCRINT', 'ODDFPRICE', 'ODDLPRICE', 'ODDLYIELD', 'XNPV']);
export const INLINE_FINANCIAL = new Set(['PMT', 'PV', 'FV', 'IPMT', 'PPMT', 'CUMIPMT', 'CUMPRINC', 'NPER', 'ISPMT', 'EFFECT', 'NOMINAL', 'RRI', 'PDURATION',
  'SLN', 'SYD', 'DB', 'DDB', 'DOLLARDE', 'DOLLARFR']);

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

function loan(name, stage, inline = false) {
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
      // Inlined (no list): the interest's sum as a geometric series's, of periods a to b (whole),
      // the first period's interest none when payments are due at its start.
      if (inline) {
        stage(`${truncNum('p1')} AS pa, ${truncNum('p2')} AS pb`);
        stage('CASE WHEN due=1 AND pa=1 THEN 2 ELSE pa END AS ia');
        stage('pay*(1+r*due) AS due_pay, (pow(1+r,pb)-pow(1+r,ia-1))/nullif(r,0) AS geo');
        stage('-((r*pv+due_pay)*geo-due_pay*(pb-ia+1))/(1+r*due) AS cum');
        return ck(`${rn} AND r>0 AND pv>0 AND p1>=1 AND p2 BETWEEN p1 AND n`, name === 'CUMIPMT' ? 'cum' : 'pay*(pb-pa+1)-cum');
      }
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
      const valid = `n>0 AND guess > -1 AND ${due}`;
      const val = `pv*${gr}+pay*(1+z*due)*${ann}+fv`, drv = `pv*${dg}+pay*(due*${ann}+(1+z*due)*${da})`;
      if (inline) return { recursive: true, name, valid, guess: 'guess', value: val, derivative: drv, floor: '-1', failure: NAN };
      return ck(valid, solve('guess', val, drv, '-1', NAN));
    }
    case 'ISPMT': return ck('n<>0', '-pv*r*(1-per/nullif(n,0))');
    case 'EFFECT': return ck(`r>0 AND ${truncNum('n')}>=1`, `pow(1+r/nullif(${truncNum('n')},0),${truncNum('n')})-1`);
    case 'NOMINAL': return ck(`r>0 AND ${truncNum('n')}>=1`, `${truncNum('n')}*(pow(1+r,1/nullif(${truncNum('n')},0))-1)`);
    case 'RRI': return ck('n>0 AND pv<>0 AND fv/nullif(pv,0)>=0', 'pow(fv/nullif(pv,0),1/nullif(n,0))-1');
    case 'PDURATION': return ck('r>0 AND pv>0 AND fv>0', '(ln(fv)-ln(pv))/nullif(ln(1+r),0)');
  }
}

function depreciation(name, stage) {
  const valid = 'cost>=0 AND salvage>=0 AND life>0';
  const ck = (cond, expr) => checked(name, `${valid} AND ${cond}`, expr);
  switch (name) {
    case 'SLN': return ck('TRUE', '(cost-salvage)/nullif(life,0)');
    case 'SYD': return ck('per>0 AND per<=life', '(cost-salvage)*(life-per+1)*2/nullif(life*(life+1),0)');
    case 'DB':
      stage('CASE WHEN cost=0 THEN 0 ELSE round(1-pow(salvage/nullif(cost,0),1/nullif(life,0)),3) END AS rr');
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
        ELSE ${D.min(sequence(`ceil(${t})`), `k:
          salvage+(${book('k')}-salvage)*(life-${t})/nullif(life-k,0)`)} END)`;
      return ck('factor>0 AND p1>=0 AND p2 BETWEEN p1 AND life', `${remaining('p1')}-${remaining('p2')}`);
    }
  }
}

const febEnd = d => `(${D.monthOf(d)}=2 AND ${d}=${D.lastDay(d)})`;
function days30(a, b) {
  const us1 = `(${D.dayOf(a)}=31 OR ${febEnd(a)})`;
  const us2 = `((${D.dayOf(b)}=31 AND (${D.dayOf(a)}>=30 OR ${febEnd(a)})) OR (${febEnd(a)} AND ${febEnd(b)}))`;
  return `(360*(${D.yearOf(b)}-${D.yearOf(a)})+30*(${D.monthOf(b)}-${D.monthOf(a)})+CASE WHEN basis=4
    THEN least(${D.dayOf(b)},30)-least(${D.dayOf(a)},30)
    ELSE (CASE WHEN ${us2} THEN 30 ELSE ${D.dayOf(b)} END)-(CASE WHEN ${us1} THEN 30 ELSE ${D.dayOf(a)} END) END)`;
}
const days = (a, b) => `(CASE WHEN basis IN (0,4) THEN ${days30(a, b)} ELSE ${D.sub(b, a)} END)`;
function yearFraction(dt = 'dt', mat = 'mat') {
  // Actual/actual: up to a year use the leap-day rule; over a year use the average
  // length of the calendar years touched (including the year of maturity).
  const leap = d => `${D.dayOf(D.lastDay(`make_date(${D.yearOf(d)},2,1)`) )}=29`;
  return `(CAST(${days(dt, mat)} AS DOUBLE)/(CASE WHEN basis IN (0,2,4) THEN 360.0 WHEN basis=3 THEN 365.0
    WHEN ${mat} > ${dt} + ${D.year} THEN
      CAST(${D.sub(`make_date(${D.yearOf(mat)}+1,1,1)`, `make_date(${D.yearOf(dt)},1,1)`)} AS DOUBLE)/(${D.yearOf(mat)}-${D.yearOf(dt)}+1)
    WHEN (${D.yearOf(dt)}=${D.yearOf(mat)} AND ${leap(dt)}) OR (${leap(dt)} AND ${D.monthOf(dt)}<=2)
      OR (${leap(mat)} AND ${mat}>=${D.lastDay(`make_date(${D.yearOf(mat)},2,1)`)}) THEN 366.0 ELSE 365.0 END))`;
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
      const v = `mat>dt AND mat<=dt+${D.year}`;
      stage(`${D.sub('mat', 'dt')} AS d`);
      if (name === 'TBILLYIELD') return checked(name, `${v} AND price>0`, '(100-price)/price*360/d');
      if (name === 'TBILLPRICE') return checked(name, `${v} AND disc>0`, '100*(1-disc*d/360)');
      stage('1-disc*d/360 AS pr, CASE WHEN d=366 THEN 366 ELSE 365 END AS yr');
      return checked(name, `${v} AND disc>0 AND pr>0`, `CASE WHEN d<=182 THEN 365*disc/(360-disc*d)
        ELSE 2*(1/pr-1)/(d/yr+sqrt(pow(d/yr,2)+(2*d/yr-1)*(1/pr-1))) END`);
    }
    case 'DOLLARDE': case 'DOLLARFR':
      stage(`${truncNum('denom')} AS den`);
      stage('pow(10,ceil(log10(greatest(1,den)))) AS scale');
      return checked(name, 'den>=1', `${truncNum('val')}+(val-${truncNum('val')})*${name === 'DOLLARDE' ? 'scale/den' : 'den/scale'}`);
  }
}

function bonds(name, stage) {
  if (!name.startsWith('COUP') && !['PRICE', 'YIELD', 'DURATION', 'MDURATION'].includes(name)) return;
  const valid = 'mat>dt AND basis IN (0,1,2,3,4) AND freq IN (1,2,4)';
  const ck = (expr, cond = 'TRUE') => checked(name, `${valid} AND ${cond}`, expr);
  stage(`CAST(12/nullif(freq,0) AS INTEGER) AS months_step`);
  // Anchor every coupon directly to maturity, preserving end-of-month schedules.
  const couponDate = n => `(CASE WHEN mat=${D.lastDay('mat')} THEN ${D.lastDay(`mat-${D.months(`CAST((${n})*months_step AS INTEGER)`)}`)}
    ELSE CAST(mat-${D.months(`CAST((${n})*months_step AS INTEGER)`)} AS DATE) END)`;
  stage(`${D.idiv(D.monthsBetween('dt', 'mat'), 'nullif(months_step,0)')} AS approx`);
  stage(`approx+CASE WHEN ${couponDate('approx')}>dt THEN 1 ELSE 0 END AS nc`);
  if (name === 'COUPNUM') return ck('nc');
  stage(`${couponDate('nc')} AS prevdt, ${couponDate('nc-1')} AS nextdt`);
  if (name === 'COUPPCD' || name === 'COUPNCD') return ck(name === 'COUPPCD' ? 'prevdt' : 'nextdt');
  stage(`CASE WHEN basis=1 THEN ${D.sub('nextdt', 'prevdt')} WHEN basis=3 THEN 365/freq ELSE 360/freq END AS period_days,
    ${days('prevdt', 'dt')} AS elapsed`);
  stage(`CASE WHEN basis IN (0,4) THEN period_days-elapsed ELSE ${D.sub('nextdt', 'dt')} END AS left_days`);
  if (name === 'COUPDAYS') return ck('period_days');
  if (name === 'COUPDAYBS') return ck('elapsed');
  if (name === 'COUPDAYSNC') return ck('left_days');
  stage('100*coupon/freq AS cp, left_days/period_days AS w');
  const cash = name.endsWith('DURATION') ? '(cp+CASE WHEN k=nc-1 THEN 100 ELSE 0 END)' : '(cp+CASE WHEN k=nc-1 THEN redeem ELSE 0 END)';
  const discounted = z => `${cash}/pow(1+${z}/freq,k+w)`;
  const list = sequence('nc'), pv = z => sum(list, discounted(z));
  // MDURATION: DURATION over 1 + yld / freq.
  if (name.endsWith('DURATION')) return ck(`${sum(list, `(k+w)*${discounted('yld')}`)}/(${pv('yld')}*freq)${name === 'MDURATION' ? '/(1+yld/freq)' : ''}`, 'coupon>=0 AND yld>=0');
  if (name === 'PRICE') return ck(`(CASE WHEN nc=1 THEN (redeem+cp)/(1+w*yld/freq)
    ELSE ${pv('yld')} END)-cp*elapsed/period_days`, 'coupon>=0 AND yld>=0 AND redeem>0');
  stage('price+cp*elapsed/period_days AS dirty');
  if (D.noLateral) return { recursive: true, name, valid: `${valid} AND coupon>=0 AND price>0 AND redeem>0`, guess: '0.05e0',
    value: `${pv('z')}-dirty`, derivative: sum(list, `-(k+w)*${discounted('z')}/(freq+z)`), floor: '-freq', failure: NAN,
    wrap: ans => `CASE WHEN nc=1 THEN ((redeem+cp)/dirty-1)*freq/w ELSE ${ans} END` };
  return ck(`CASE WHEN nc=1 THEN ((redeem+cp)/dirty-1)*freq/w ELSE
    ${solve('0.05', `${pv('z')}-dirty`, sum(list, `-(k+w)*${discounted('z')}/(freq+z)`), '-freq', NAN)} END`,
  'coupon>=0 AND price>0 AND redeem>0');
}

// A coupon date k periods of months_step months from an anchor coupon (k < 0 before it); an
// anchor at the end of a month keeps its schedule at the ends of months.
const shifted = (anchor, k) => `(CASE WHEN ${anchor}=${D.lastDay(anchor)} THEN ${D.lastDay(`CAST(${anchor}+${D.months(`CAST((${k})*months_step AS INTEGER)`)} AS DATE)`)}
  ELSE CAST(${anchor}+${D.months(`CAST((${k})*months_step AS INTEGER)`)} AS DATE) END)`;
// A coupon period's normal length in days, of its start a and end b.
const normal = (a, b) => `(CASE WHEN basis=1 THEN ${D.sub(`(${b})`, `(${a})`)} WHEN basis=3 THEN 365/freq ELSE 360/freq END)`;
// The coupon periods [a, b] around an anchor coupon, from k0 to k1 periods from it.
const periods = (anchor, k0, k1) => D.map(sequence(`(${k1})+1`, k0),
  `k: ${D.pair(shifted(anchor, 'k-1'), shifted(anchor, 'k'))}`, '\n  ');
// The days of [lo, hi] (none when hi is not after lo).
const span = (lo, hi) => `(CASE WHEN ${hi}>${lo} THEN ${days(lo, hi)} ELSE 0 END)`;
// The periods from the anchor to the one holding d (a whole number, either side).
const reach = (anchor, d) => `CAST(floor(${D.monthsBetween(anchor, d)}/months_step) AS BIGINT)`;
const validBond = 'basis IN (0,1,2,3,4) AND freq IN (1,2,4)';

function interestAndOdd(name, stage) {
  switch (name) {
    case 'PRICEMAT': case 'YIELDMAT': {
      // Actual/actual: the days over YEARFRAC's year from issue to settlement: within one year,
      // 366 when it holds a February 29, else 365; past one, its years' average (Power BI:
      // adv-fn-pricemat, adv-fn-pricemat-yieldmat-basis1-years).
      const days = y => `(${D.sub(`make_date(${y}+1,1,1)`, `make_date(${y},1,1)`)})`;
      const feb29 = y => `(${days(y)}=366 AND ${D.feb29(y)} BETWEEN issue AND dt)`;
      const yi = D.yearOf('issue'), yd = D.yearOf('dt');
      const year = `(CASE WHEN ${yi}=${yd} THEN CAST(${days(yi)} AS DOUBLE)
        WHEN dt<=issue+${D.year} THEN CASE WHEN ${feb29(yi)} OR ${feb29(yd)} THEN 366.0 ELSE 365.0 END
        ELSE CAST(${D.sub(`make_date(${yd}+1,1,1)`, `make_date(${yi},1,1)`)} AS DOUBLE)/(${yd}-${yi}+1) END)`;
      const frac = (a, b) => `(CASE WHEN basis=1 THEN CAST(${D.sub(b, a)} AS DOUBLE)/${year}
        ELSE ${yearFraction(a, b)} END)`;
      stage(`${frac('issue', 'mat')} AS fim, ${frac('issue', 'dt')} AS fis, ${frac('dt', 'mat')} AS fsm`);
      const valid = 'mat>dt AND dt>=issue AND basis IN (0,1,2,3,4) AND rate>=0';
      if (name === 'PRICEMAT') return checked(name, `${valid} AND yld>=0`, '100*((1+fim*rate)/(1+fsm*yld)-fis*rate)');
      return checked(name, `${valid} AND price>0`, '((1+fim*rate)/(price/100+fis*rate)-1)/fsm');
    }
    case 'AMORLINC': case 'AMORDEGRC': {
      const valid = 'basis IN (0,1,3,4) AND rate>0 AND cost>=0 AND salvage>=0 AND per>=0 AND fper>=bought';
      stage(`${yearFraction('bought', 'fper')} AS yf, ${truncNum('per')} AS p`);
      if (name === 'AMORLINC') {
        // The first period its share of a year, then whole periods of cost * rate, then the rest.
        stage('cost*rate AS one, yf*rate*cost AS first_dep');
        stage(`${truncNum('(cost-salvage-first_dep)/nullif(one,0)')} AS whole`);
        return checked(name, valid, `CASE WHEN p=0 THEN first_dep WHEN p<=whole THEN one
          WHEN p=whole+1 THEN cost-salvage-one*whole-first_dep ELSE 0 END`);
      }
      // Power BI's rule (adv-fn-amordegrc-short-life-periods, adv-fn-amordegrc, -life-*): the rate
      // by the asset's life (1 / rate years): up to 4 1.5 (under 3 too), up to 6 2, past 6 2.5.
      // Each period's depreciation rounded, of the book value; the two periods from ceil(life) - 2
      // each half the book value the first of them starts with; a period starting below the
      // salvage nothing, and none after the two.
      stage('rate*CASE WHEN 1/rate<=4 THEN 1.5 WHEN 1/rate<=6 THEN 2 ELSE 2.5 END AS rr, ceil(1/rate-1e-9)-2 AS h');
      stage('round(yf*rr*cost) AS first_dep');
      // A life (1 / rate) of 2 years or less is DAX's error (Power BI: a rate of 0.5 raises,
      // adv-fn-amordegrc-coefficients; lives of 2.2 and 4.5 answer).
      return checked(name, `${valid} AND 1/rate>2`, `CASE WHEN p>h+1 THEN 0 ELSE (WITH RECURSIVE fin_amor(n, book, dep, half) AS (
        SELECT 0, cost-first_dep, first_dep, CAST(NULL AS DOUBLE)
        UNION ALL SELECT n+1, book-nd, nd, CASE WHEN n+1=h THEN round(book*0.5) ELSE half END
        FROM fin_amor CROSS JOIN LATERAL (SELECT CASE WHEN book<salvage THEN 0 WHEN n+1=h THEN round(book*0.5)
          WHEN n+1=h+1 THEN half ELSE round(rr*book) END AS nd) AS fin_nd WHERE n<p)
        SELECT dep FROM fin_amor ORDER BY n DESC LIMIT 1) END`);
    }
    case 'ACCRINT': {
      // Each coupon period from issue to settlement: a whole one 1, part of one its days over its
      // normal length. calc_method changes nothing (Power BI: FALSE after the first coupon
      // answers as TRUE, adv-fn-accrint-calc-method).
      // At basis 1 each part over one length: the days of the period that ends at the first
      // coupon (Power BI: adv-fn-accrint-calc-method's end of a month, 247 / 182).
      stage('CAST(12/nullif(freq,0) AS INTEGER) AS months_step, issue AS st');
      stage(`${D.sub('fcoup', shifted('fcoup', '-1'))} AS e1`);
      const part = D.sum(periods('fcoup', `${reach('fcoup', 'st')}-1`, `${reach('fcoup', 'dt')}+2`), `q:
        CASE WHEN least(dt,q.b)<=greatest(st,q.a) THEN 0 WHEN q.a>=st AND q.b<=dt THEN 1
        ELSE ${span('greatest(st,q.a)', 'least(dt,q.b)')}/(CASE WHEN basis=1 THEN e1 ELSE ${normal('q.a', 'q.b')} END) END`);
      return checked(name, `${validBond} AND dt>issue AND rate>0 AND par>0`, `par*rate/freq*${part}`);
    }
    case 'ODDFPRICE': case 'ODDFYIELD': {
      // The quasi-coupon periods before the first coupon back to the one holding issue: of each
      // what is from issue (DC), what from issue to settlement (A); of the one holding
      // settlement its days to its end (DSC) over its length (E), with Nq whole ones after it.
      stage('CAST(12/nullif(freq,0) AS INTEGER) AS months_step, 100*rate/freq AS cp');
      stage(`${D.filter(periods('fcoup', `${reach('fcoup', 'issue')}-1`, '0'), 'q: q.b>issue')} AS odd,
        ${D.idiv(D.monthsBetween('fcoup', 'mat'), 'months_step')} AS m`);
      // (A whole quasi-coupon period after issue is 1, not its days over the normal length: Power BI at
      // basis 3, adv-fn-oddfprice-long-first's 365 / 4.)
      stage(`${D.sum('odd', `q: CASE WHEN q.a>=issue THEN 1 ELSE ${span('greatest(issue,q.a)', 'q.b')}/${normal('q.a', 'q.b')} END`)} AS dc,
        ${D.sum('odd', `q: ${span('greatest(issue,q.a)', 'least(dt,q.b)')}/${normal('q.a', 'q.b')}`)} AS acc,
        ${D.idx ? D.idx(D.filter('odd', 'q: q.a<=dt AND dt<q.b'), 1) : `${D.filter('odd', 'q: q.a<=dt AND dt<q.b')}[1]`} AS sq, ${D.len(D.filter('odd', 'q: q.a>dt'))} AS nq`);
      stage(`nq+${span('dt', 'sq.b')}/${normal('sq.a', 'sq.b')} AS lead`);
      const price = z => `(redeem/pow(1+${z}/freq,m+lead)+cp*dc/pow(1+${z}/freq,lead)
        +${sum(sequence('m+1', '1'), `cp/pow(1+${z}/freq,k+lead)`)}-cp*acc)`;
      const valid = `${validBond} AND mat>fcoup AND fcoup>dt AND dt>issue AND rate>=0 AND redeem>0`;
      if (name === 'ODDFPRICE') return checked(name, `${valid} AND yld>=0`, price('yld'));
      const h = '1e-7';
      if (D.noLateral) return { recursive: true, name, valid: `${valid} AND price>0`, guess: '0.1e0',
        value: `${price('z')}-price`, derivative: `(${price(`(z+${h})`)}-${price('z')})/${h}`, floor: '-freq', failure: NAN };
      return checked(name, `${valid} AND price>0`, solve('0.1', `${price('z')}-price`,
        `(${price(`(z+${h})`)}-${price('z')})/${h}`, '-freq', NAN));
    }
    case 'ODDLPRICE': case 'ODDLYIELD': {
      // (A quasi-coupon period at basis 2 its actual days, as at 1: Power BI, adv-fn-oddlprice-long-last.)
      const normalL = (a, b) => `(CASE WHEN basis IN (1,2) THEN ${D.sub(`(${b})`, `(${a})`)} WHEN basis=3 THEN 365/freq ELSE 360/freq END)`;
      // The quasi-coupon periods from the last coupon to maturity: of each what is before
      // maturity (DC), before settlement (A), from settlement to maturity (DSC).
      stage('CAST(12/nullif(freq,0) AS INTEGER) AS months_step, 100*rate/freq AS cp');
      stage(`${D.filter(periods('lcoup', '1', `${reach('lcoup', 'mat')}+2`), 'q: q.a<mat')} AS odd`);
      stage(`${D.sum('odd', `q: ${span('q.a', 'least(mat,q.b)')}/${normalL('q.a', 'q.b')}`)} AS dc,
        ${D.sum('odd', `q: ${span('q.a', 'least(dt,q.b)')}/${normalL('q.a', 'q.b')}`)} AS acc,
        ${D.sum('odd', `q: ${span('greatest(dt,q.a)', 'least(mat,q.b)')}/${normalL('q.a', 'q.b')}`)} AS dsc`);
      const valid = `${validBond} AND mat>dt AND dt>lcoup AND rate>=0 AND redeem>0`;
      if (name === 'ODDLPRICE') return checked(name, `${valid} AND yld>=0`, '(redeem+dc*cp)/(1+dsc*yld/freq)-acc*cp');
      return checked(name, `${valid} AND price>0`, '((redeem+dc*cp)/(price+acc*cp)-1)*freq/dsc');
    }
  }
}

function cashflows(name, args, inline) {
  const [flows, rate, alt] = args;
  const val = z => sum('flows', `f.amount/pow(1+${z},(${D.sub('f.dt', 'first_dt')})/${D.year365})`, 'f');
  const inputs = [`${D.flows(flows)} AS flows`, `CAST(${rate} AS DOUBLE) AS rr`];
  if (alt !== undefined) inputs.push(`CAST(${alt} AS DOUBLE) AS alternate`);
  const failure = alt === undefined ? NAN : 'alternate';
  if (name === 'XNPV') return bind(inputs, [`${D.min('flows', 'f: f.dt')} AS first_dt`], checked(name, 'rr > -1', val('rr')), inline);
  return bind(inputs, ['list_min(list_transform(flows, lambda f: f.dt)) AS first_dt', ...xirrStages()], `CASE WHEN rr > -1
    AND list_min(list_transform(flows, lambda f: f.amount)) < 0 AND list_max(list_transform(flows, lambda f: f.amount)) > 0
    AND jb IS NOT NULL THEN ${xirrBisect()} ELSE ${failure} END`);
}

// XIRR as Power BI solves it (adv-fn-xirr-probe-*: 1,038 answers matched to the bit). On v = 1 +
// rate: f(v) = sum of amount * v^-(days from the first date / 365), a sum of 0 counted positive.
// From v0 = 1 + guess the root is bracketed by doubling v0 (f(v0) >= 0) or halving it, then the
// bracket halved until it is narrower than 1e-8 * max(1, lo) and |f(lo)| < 1e-8 * |the amount on
// the first date|; the answer is the bracket's end away from the guess, less 1.
const xf = v => `list_reduce(list_transform(flows, lambda f: f.amount*pow(1+((${v})-1), -(f.dt-first_dt)/365.0)), lambda p, q: p+q)`;
function xirrStages() {
  return [`1+rr AS v0, abs(list_sum(list_transform(list_filter(flows, lambda f: f.dt=first_dt), lambda f: f.amount))) AS s0`,
    `${xf('v0')} >= 0 AS up`,
    `CASE WHEN up THEN list_position(list_transform(range(1,64), lambda j: ${xf('v0*pow(2,j)')} < 0), true)
      ELSE list_position(list_transform(range(1,64), lambda j: ${xf('v0/pow(2,j)')} >= 0), true) END AS jb`];
}
function xirrBisect() {
  return `(WITH RECURSIVE fin_bis(i, lo, hi, flo) AS (
    SELECT 0, a, b, ${xf('a')} FROM (SELECT CASE WHEN up THEN v0*pow(2,jb-1) ELSE v0/pow(2,jb) END AS a,
      CASE WHEN up THEN v0*pow(2,jb) ELSE v0/pow(2,jb-1) END AS b) AS fin_ab
    UNION ALL SELECT i+1, CASE WHEN fm >= 0 THEN m ELSE lo END, CASE WHEN fm >= 0 THEN hi ELSE m END, CASE WHEN fm >= 0 THEN fm ELSE flo END
    FROM fin_bis CROSS JOIN LATERAL (SELECT (lo+hi)/2 AS m) AS fin_m CROSS JOIN LATERAL (SELECT ${xf('m')} AS fm) AS fin_f
    WHERE i < 200 AND NOT (i > 0 AND hi-lo < 1e-8*greatest(1,lo) AND abs(flo) < 1e-8*s0))
    SELECT CASE WHEN up THEN hi ELSE lo END - 1 FROM fin_bis ORDER BY i DESC LIMIT 1)`;
}

function dateArg(sql, t) {
  return ['int', 'decimal', 'double'].includes(t)
    ? `(DATE '1899-12-30' + ${D.days(`CAST(${truncNum(sql)} AS INTEGER)`)})` : `CAST(${sql} AS DATE)`;
}

// o.inline: each stage's names in place (inlined), the functions of o.fns alone (else
// INLINE_FINANCIAL); o.dates: the engine's date arithmetic (POLARS_DATES), else DuckDB's.
export function financialSQL(fn, args, nodes = [], o = {}) {
  const saved = D;
  D = o.dates ?? DUCK_DATES;
  try { return financial(fn, args, nodes, o); } finally { D = saved; }
}
function financial(fn, args, nodes, o) {
  if (fn === 'dax_cashflow') return D.flow(args[0], dateArg(args[1], nodes[1]?.t));
  if (!fn.startsWith('dax_')) return;
  const name = fn.slice(4).toUpperCase(), spec = financialArgs[name];
  if (!spec || (o.inline && !(o.fns ?? INLINE_FINANCIAL).has(name))) return;
  if (name === 'XNPV' || name === 'XIRR') return cashflows(name, args, o.inline);
  if (name === 'AMORDEGRC' && o.inline) return amordegrcNoLateral(args, nodes);
  const ids = spec.split(' ').map(s => s.split('=')[0]);
  const inputs = args.map((sql, i) => `${financialDates.has(ids[i]) ? dateArg(sql, nodes[i]?.t) : `CAST(${sql} AS DOUBLE)`} AS ${ids[i]}`);
  const stages = [], stage = s => stages.push(s);
  return bind(inputs, stages, loan(name, stage, o.inline) ?? depreciation(name, stage) ?? security(name, stage) ?? bonds(name, stage) ?? interestAndOdd(name, stage), o.inline, o.lift);
}
