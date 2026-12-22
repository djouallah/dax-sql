// DAX and Apache Ossie's portable SQL (OSSIE_SQL_2026), both ways, for formats/ossie.js. Not
// part of the package's API.
//   measureSql(ast, tables, measures)     a measure as a dataset-scoped metric, or null
//   measureSql(ast, tables, measures, at) a measure of other measures as a model-scoped metric
//   columnSql(ast, table)                 a calculated column as a field expression, or null
//   metricDax(sql, dataset, datasets)     a metric's SQL as the DAX of a measure
//   fieldDax(sql, table, columns)         a field's SQL as the DAX of a calculated column
// DAX goes to SQL only where the two give the same numbers, BLANK and NULL included; anything
// else is null, and the caller keeps the DAX. So:
//   - a measure reads the columns of one table only, which is the metric's dataset;
//   - SUM, AVERAGE, MIN, MAX, COUNT, COUNTA, COUNTROWS, DISTINCTCOUNT, DISTINCTCOUNTNOBLANK,
//     their X forms over that table, DIVIDE, * and a division by a number, ROUND to a number
//     of places (both round a half away from zero), and a measure reference (inlined: a
//     dataset's metric cannot reference another);
//   - a measure made only of measures that are a dataset's metric in SQL is the model's, each
//     of them AGG(dataset.metric): the one place a metric may evaluate another;
//   - not + or -: BLANK + 1 is 1 in DAX and NULL + 1 is NULL in SQL;
//   - not CALCULATE: a filter argument replaces the filter on its column, which no SQL
//     aggregate says; nor VAR, IF, time intelligence, RELATED...
// A count over no rows is BLANK in DAX and 0 in SQL, hence NULLIF(COUNT(..), 0); a division is
// a double in DAX whatever its operands, hence CAST(.. AS DOUBLE). The way back reads that
// subset as it is written, and the plain forms other tools write (COUNT(*), a / b, a + b), and
// in a dataset's metric a column of its source, source.column, as the field that is that column.
import { parseExpression } from '../src/parser.js';

// SQL's reserved words that are also likely column names; such a name is quoted.
const RESERVED = new Set(`ALL AND ANY AS ASC AT BETWEEN BY CASE CAST CHECK COLUMN CREATE CROSS CURRENT
  CURRENT_DATE CURRENT_TIME CURRENT_TIMESTAMP CURRENT_USER DATE DAY DEFAULT DELETE DESC DISTINCT DROP
  ELSE END EXCEPT EXISTS FALSE FETCH FILTER FOR FROM FULL GROUP HAVING HOUR IN INNER INSERT INTERSECT
  INTERVAL INTO IS JOIN KEY LEFT LIKE LIMIT MINUTE MONTH NATURAL NOT NULL OFFSET ON OR ORDER OUTER OVER
  PARTITION RIGHT ROW ROWS SECOND SELECT SET SOME TABLE THEN TIME TIMESTAMP TO TRUE UNION UNIQUE
  UPDATE USER USING VALUE VALUES WHEN WHERE WINDOW WITH YEAR`.split(/\s+/));
const quoted = n => `"${n.replace(/"/g, '""')}"`;
// A column of the source (a field's expression, a calculated column's operands): the database's
// name, quoted as it is when it has to be ("date", the column date).
export const sqlName = n => (/^[A-Za-z_][A-Za-z0-9_]*$/.test(n) && !RESERVED.has(n.toUpperCase()) ? n : quoted(n));
// A name the document declares (a field, a dataset, a metric), read in a metric. OSSIE_SQL_2026
// upper-cases a regular identifier, a declared name too, and matches a quoted one as written: the
// field date is DATE, which "date" is not. So a regular name SQL reserves is quoted upper-cased,
// as one with a letter beyond ASCII (été, ÉTÉ); any other is quoted as it is.
export const declaredName = n => {
  if (!/^[\p{L}_][\p{L}\p{N}_]*$/u.test(n)) return quoted(n);
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(n) && !RESERVED.has(n.toUpperCase()) ? n : quoted(n.toUpperCase());
};

const lc = s => String(s).toLowerCase();
const NUMERIC = ['Integer', 'Decimal', 'Float'];
const wider = (a, b) => NUMERIC[Math.max(NUMERIC.indexOf(a), NUMERIC.indexOf(b))];
const paren = x => (x.bin ? `(${x.sql})` : x.sql);
const num = a => a?.k === 'num' || (a?.k === 'neg' && a.e.k === 'num');
const numText = a => (a.k === 'neg' ? `-${a.e.v}` : a.v);
const toDouble = x => (x.type === 'Float' && !x.bin ? x.sql : `CAST(${x.sql} AS DOUBLE)`);

// --- DAX -> SQL -------------------------------------------------------------------------------

// `tables`: Map(lower-cased name -> { name, columns: Map(lower-cased name -> { name, type,
// source }) }); `measures`: Map(lower-cased name -> { ast }). The result is { sql, type, table }:
// `table` the one table it reads, the metric's dataset. With `metricAt` (a measure's name -> the
// { dataset, name, type } of the dataset's metric it is in SQL, or nothing), a measure reference
// is AGG(dataset.metric) and the measure reads no column itself: the result is the model's
// metric, its `table` null.
export function measureSql(ast, tables, measures, metricAt) {
  const reads = new Set();
  const seen = new Set();
  const column = (c, t) => {
    const col = t?.columns.get(lc(c.name));
    if (!col) return null;
    reads.add(t.name);
    return col;
  };
  const tableOf = name => tables.get(lc(name));
  // A column named in an aggregate: T[c] (or [c] inside an iterator over T).
  const colRef = (a, row) => {
    if (a?.k !== 'col') return null;
    const t = a.table == null ? row : tableOf(a.table);
    if (row && t !== row) return null;
    return column(a, t);
  };
  function rowExpr(a, row) {
    if (!a) return null;
    if (num(a)) return { sql: numText(a), type: /^-?\d+$/.test(numText(a)) ? 'Integer' : 'Float', lit: true };
    if (a.k === 'col') {
      const c = colRef(a, row);
      return c && NUMERIC.includes(c.type) ? { sql: declaredName(c.name), type: c.type } : null;
    }
    // CONVERT(T[x], DOUBLE): x as a double, as SQL's AVG makes any number (AVG(x) is it).
    if (a.k === 'call' && a.fn === 'CONVERT' && a.args.length === 2 && a.args[1].k === 'name' && /^DOUBLE$/i.test(a.args[1].name)) {
      const x = rowExpr(a.args[0], row);
      return x && !x.lit && !x.bin ? { sql: toDouble(x), type: 'Float', bin: x.type !== 'Float', of: x } : null;
    }
    return arith(a, x => rowExpr(x, row));
  }
  // * of two, or / by a number other than 0: the operators with the same BLANK rules as NULL.
  // A fixed decimal times a decimal number, or divided by a number, is a fixed decimal in DAX,
  // rounded to four places: ROUND(.., 4) in SQL. Two fixed decimals multiplied are a decimal
  // number; times a whole number, a fixed decimal, exact.
  function arith(a, sub) {
    if (a.k !== 'bin') return null;
    if (a.op === '*') {
      const l = sub(a.l), r = sub(a.r);
      if (!l || !r || (l.lit && r.lit)) return null;
      const sql = `${paren(l)} * ${paren(r)}`, agg = l.agg || r.agg;
      const dec = [l.type, r.type];
      if (dec.includes('Decimal') && dec.includes('Float')) return { sql: `ROUND(${sql}, 4)`, type: 'Decimal', agg };
      return { sql, type: dec[0] === 'Decimal' && dec[1] === 'Decimal' ? 'Float' : wider(l.type, r.type), bin: true, agg };
    }
    if (a.op === '/' && num(a.r) && Number(numText(a.r)) !== 0) {
      const l = sub(a.l);
      if (!l || l.lit) return null;
      if (l.type === 'Decimal') return { sql: `ROUND(${paren(l)} / ${numText(a.r)}, 4)`, type: 'Decimal', agg: l.agg };
      return { sql: `${toDouble(l)} / ${numText(a.r)}`, type: 'Float', bin: true, agg: l.agg };
    }
    return null;
  }
  const AGG = { SUM: 'SUM', AVERAGE: 'AVG', MIN: 'MIN', MAX: 'MAX' };
  const AGGX = { SUMX: 'SUM', AVERAGEX: 'AVG', MINX: 'MIN', MAXX: 'MAX' };
  function aggregate(fn, inner) {
    if ((fn === 'SUM' || fn === 'AVG') && !NUMERIC.includes(inner.type)) return null;
    // An average of a double: AVG of the number, which SQL's AVG makes a double.
    if (fn === 'AVG' && inner.of) inner = { ...inner.of, type: 'Float', double: true };
    const arg = fn === 'AVG' && inner.type === 'Integer' ? `CAST(${inner.sql} AS DOUBLE)` : inner.sql;
    // DAX's average of fixed decimals is one, rounded to four places; SQL's is not rounded.
    if (fn === 'AVG' && inner.type === 'Decimal') return { sql: `ROUND(AVG(${arg}), 4)`, type: 'Decimal', agg: true };
    return { sql: `${fn}(${arg})`, type: fn === 'AVG' ? 'Float' : inner.type, agg: true };
  }
  function expr(a) {
    if (!a) return null;
    if (num(a)) return { sql: numText(a), type: /^-?\d+$/.test(numText(a)) ? 'Integer' : 'Float', lit: true };
    if (a.k === 'col' && a.table == null && metricAt) {
      const at = metricAt(a.name);
      return at ? { sql: `AGG(${declaredName(at.dataset)}.${declaredName(at.name)})`, type: NUMERIC.includes(at.type) ? at.type : 'Float', agg: true } : null;
    }
    if (a.k === 'col' && a.table == null) {
      const m = measures.get(lc(a.name));
      if (!m || seen.has(lc(a.name))) return null;
      seen.add(lc(a.name));
      const x = expr(m.ast);
      seen.delete(lc(a.name));
      return x;
    }
    if (a.k === 'bin') return arith(a, expr);
    if (a.k !== 'call') return null;
    const args = a.args;
    if (AGG[a.fn] && args.length === 1) {
      const c = colRef(args[0]);
      return c && aggregate(AGG[a.fn], { sql: declaredName(c.name), type: c.type });
    }
    if (AGGX[a.fn] && args.length === 2 && args[0].k === 'name') {
      const t = tableOf(args[0].name);
      const inner = t && rowExpr(args[1], t);
      if (!inner || inner.lit) return null;
      reads.add(t.name);
      return aggregate(AGGX[a.fn], inner);
    }
    if ((a.fn === 'COUNT' || a.fn === 'COUNTA' || a.fn === 'DISTINCTCOUNTNOBLANK' || a.fn === 'DISTINCTCOUNT') && args.length === 1) {
      const c = colRef(args[0]);
      if (!c) return null;
      const f = declaredName(c.name);
      const count = a.fn === 'COUNT' || a.fn === 'COUNTA' ? `COUNT(${f})`
        : a.fn === 'DISTINCTCOUNTNOBLANK' ? `COUNT(DISTINCT ${f})`
        // DISTINCTCOUNT counts BLANK as a value; COUNT(DISTINCT) skips NULL.
          : `COUNT(DISTINCT ${f}) + MAX(CASE WHEN ${f} IS NULL THEN 1 ELSE 0 END)`;
      return { sql: `NULLIF(${count}, 0)`, type: 'Integer', agg: true };
    }
    if (a.fn === 'COUNTROWS' && args.length === 1 && args[0].k === 'name') {
      const t = tableOf(args[0].name);
      if (!t) return null;
      reads.add(t.name);
      return { sql: 'NULLIF(COUNT(*), 0)', type: 'Integer', agg: true };
    }
    if (a.fn === 'ROUND' && args.length === 2 && num(args[1]) && /^-?\d+$/.test(numText(args[1]))) {
      const x = expr(args[0]);
      return x?.agg ? { sql: `ROUND(${x.sql}, ${numText(args[1])})`, type: x.type, agg: true } : null;
    }
    if (a.fn === 'DIVIDE' && (args.length === 2 || (args.length === 3 && num(args[2])))) {
      const l = expr(args[0]), r = expr(args[1]);
      if (!l || !r || !(l.agg || r.agg)) return null;
      // A fixed decimal divided by a number: one, rounded to four places.
      const fixed = l.type === 'Decimal' && (r.type === 'Integer' || r.type === 'Float');
      const q = fixed ? `ROUND(${paren(l)} / NULLIF(${r.sql}, 0), 4)` : `${toDouble(l)} / NULLIF(${r.sql}, 0)`;
      const sql = args.length === 2 ? q
        : `CASE WHEN ${paren(r)} IS NULL OR ${paren(r)} = 0 THEN ${numText(args[2])} ELSE ${fixed ? `ROUND(${paren(l)} / ${paren(r)}, 4)` : `${toDouble(l)} / ${paren(r)}`} END`;
      return { sql, type: fixed ? 'Decimal' : 'Float', bin: args.length === 2 && !fixed, agg: true };
    }
    // CONVERT(x, DOUBLE) of an aggregate: CAST, so a fixed decimal is not rounded after it.
    if (a.fn === 'CONVERT' && args.length === 2 && args[1].k === 'name' && /^DOUBLE$/i.test(args[1].name)) {
      const x = expr(args[0]);
      return x?.agg ? { sql: toDouble(x), type: 'Float', agg: true } : null;
    }
    return null;
  }
  const x = expr(ast);
  if (metricAt) return x?.agg && reads.size === 0 ? { sql: x.sql, type: x.type, table: null } : null;
  if (!x?.agg || reads.size !== 1) return null;
  return { sql: x.sql, type: x.type, table: [...reads][0] };
}

// A calculated column of `home` as a field expression: its operands are the table's data
// columns, written as their source columns (a field expression reads the source).
export function columnSql(ast, home) {
  function row(a) {
    if (!a) return null;
    if (num(a)) return { sql: numText(a), type: /^-?\d+$/.test(numText(a)) ? 'Integer' : 'Float', lit: true };
    if (a.k === 'col') {
      if (a.table != null && lc(a.table) !== lc(home.name)) return null;
      const c = home.columns.get(lc(a.name));
      return c?.source != null && NUMERIC.includes(c.type) ? { sql: sqlName(c.source), type: c.type } : null;
    }
    if (a.k !== 'bin') return null;
    if (a.op === '*') {
      const l = row(a.l), r = row(a.r);
      return l && r && !(l.lit && r.lit) ? { sql: `${paren(l)} * ${paren(r)}`, type: wider(l.type, r.type), bin: true } : null;
    }
    if (a.op === '/' && num(a.r) && Number(numText(a.r)) !== 0) {
      const l = row(a.l);
      return l && !l.lit ? { sql: `${toDouble(l)} / ${numText(a.r)}`, type: 'Float', bin: true } : null;
    }
    return null;
  }
  const x = row(ast);
  return x && !x.lit ? x.sql : null;
}

export const parseDax = text => {
  try { return parseExpression(text); } catch { return null; }
};

// --- SQL -> DAX -------------------------------------------------------------------------------

function lexSql(src) {
  const out = [];
  // Empty quoted identifiers ("") are invalid (apache/ossie#1083); regular identifiers accept
  // Unicode letters, combining marks, and decimal digits (apache/ossie#1085).
  const re = /\s+|--[^\r\n]*|\/\*[\s\S]*?\*\/|("(?:[^"]|"")+")|('(?:[^']|'')*')|(\d+(?:\.\d*)?(?:[eE][-+]?\d+)?|\.\d+(?:[eE][-+]?\d+)?)|([\p{L}_][\p{L}\p{Mn}\p{Mc}\p{Nd}_$]*)|(<>|!=|<=|>=|\|\||[-+*/%(),.=<>])/yu;
  let m;
  re.lastIndex = 0;
  while (re.lastIndex < src.length) {
    const at = re.lastIndex;
    if (!(m = re.exec(src))) throw new Error(`unexpected '${src[at]}'`);
    if (m[1]) out.push({ t: 'id', v: m[1].slice(1, -1).replace(/""/g, '"'), q: true });
    else if (m[2]) out.push({ t: 'str', v: m[2].slice(1, -1).replace(/''/g, "'") });
    else if (m[3]) out.push({ t: 'num', v: m[3] });
    else if (m[4]) out.push({ t: 'id', v: m[4], up: m[4].toUpperCase() });
    else if (m[5]) out.push({ t: 'op', v: m[5] });
  }
  return out;
}

// The SQL a metric or a field is written in, as a tree: num, str, null, bool, date, id { parts },
// call { fn, args, distinct, star }, cast { e, type, try }, case { base, whens, else },
// bin { op, l, r }, isnull { e, not }, isdistinct { l, r, not }, in { e, list, not },
// between { e, lo, hi, not }, like { e, pat, ilike, not }, not { e }, neg { e }.
function parseSql(src) {
  const toks = lexSql(src);
  let i = 0;
  const peek = (k = 0) => toks[i + k];
  const kw = (w, k = 0) => peek(k)?.t === 'id' && peek(k).up === w;
  const op = v => peek()?.t === 'op' && peek().v === v;
  const eat = v => ((op(v) || kw(v)) ? (i++, true) : false);
  const need = v => { if (!eat(v)) throw new Error(`expected ${v}`); };
  const CMP = ['=', '<>', '!=', '<', '<=', '>', '>='];
  function expr() { return or(); }
  function or() {
    let l = and();
    while (eat('OR')) l = { k: 'bin', op: 'OR', l, r: and() };
    return l;
  }
  function and() {
    let l = notExpr();
    while (eat('AND')) l = { k: 'bin', op: 'AND', l, r: notExpr() };
    return l;
  }
  function notExpr() {
    if (eat('NOT')) return { k: 'not', e: notExpr() };
    return pred();
  }
  function pred() {
    const l = add();
    if (kw('IS')) {
      i++;
      const not = eat('NOT');
      if (eat('DISTINCT')) { need('FROM'); return { k: 'isdistinct', l, r: add(), not }; }
      need('NULL');
      return { k: 'isnull', e: l, not };
    }
    const not = kw('NOT') && ['IN', 'BETWEEN', 'LIKE', 'ILIKE'].some(w => kw(w, 1)) && (i++, true);
    if (eat('IN')) {
      need('(');
      const list = [];
      do list.push(expr()); while (eat(','));
      need(')');
      return { k: 'in', e: l, list, not };
    }
    if (eat('BETWEEN')) {
      const lo = add();
      need('AND');
      return { k: 'between', e: l, lo, hi: add(), not };
    }
    if (kw('LIKE') || kw('ILIKE')) {
      const ilike = toks[i++].up === 'ILIKE';
      return { k: 'like', e: l, pat: add(), ilike, not };
    }
    const o = CMP.find(op);
    if (o) {
      i++;
      return { k: 'bin', op: o === '!=' ? '<>' : o, l, r: add() };
    }
    return l;
  }
  function add() {
    let l = mul();
    for (;;) {
      const o = ['+', '-', '||'].find(op);
      if (!o) return l;
      i++;
      l = { k: 'bin', op: o, l, r: mul() };
    }
  }
  function mul() {
    let l = unary();
    for (;;) {
      const o = ['*', '/', '%'].find(op);
      if (!o) return l;
      i++;
      l = { k: 'bin', op: o, l, r: unary() };
    }
  }
  function unary() {
    if (eat('-')) return { k: 'neg', e: unary() };
    if (eat('+')) return unary();
    return primary();
  }
  function primary() {
    const t = toks[i++];
    if (!t) throw new Error('the expression ends too soon');
    if (t.t === 'num') return { k: 'num', v: t.v };
    if (t.t === 'str') return { k: 'str', v: t.v };
    if (t.t === 'op' && t.v === '(') { const e = expr(); need(')'); return e; }
    if (t.t !== 'id') throw new Error(`unexpected ${t.v}`);
    if (!t.q && t.up === 'NULL') return { k: 'null' };
    if (!t.q && (t.up === 'TRUE' || t.up === 'FALSE')) return { k: 'bool', v: t.up === 'TRUE' };
    if (!t.q && (t.up === 'CURRENT_DATE' || t.up === 'CURRENT_TIMESTAMP' || t.up === 'CURRENT_TIME')) {
      if (op('(')) { i++; need(')'); }
      return { k: 'call', fn: t.up, args: [], distinct: false };
    }
    if (!t.q && (t.up === 'DATE' || t.up === 'TIMESTAMP' || t.up === 'TIMESTAMP_NTZ') && peek()?.t === 'str') {
      return { k: 'date', v: toks[i++].v };
    }
    if (!t.q && t.up === 'TIME' && peek()?.t === 'str') {
      return { k: 'time', v: toks[i++].v };
    }
    if (!t.q && t.up === 'CASE') {
      const base = kw('WHEN') ? null : expr();
      const whens = [];
      while (eat('WHEN')) { const when = expr(); need('THEN'); whens.push({ when, then: expr() }); }
      if (!whens.length) throw new Error('expected WHEN');
      const otherwise = eat('ELSE') ? expr() : null;
      need('END');
      return { k: 'case', base, whens, else: otherwise };
    }
    if (!t.q && t.up === 'EXTRACT' && op('(')) {
      i++;
      const part = toks[i++]?.up;
      if (!part) throw new Error('EXTRACT expects a date part');
      need('FROM');
      const e = expr();
      need(')');
      return { k: 'call', fn: 'EXTRACT', args: [{ k: 'str', v: part }, e], distinct: false };
    }
    if (!t.q && t.up === 'POSITION' && op('(')) {
      i++;
      const sub = add();
      need('IN');
      const str = expr();
      need(')');
      return { k: 'call', fn: 'POSITION', args: [sub, str], distinct: false };
    }
    if (!t.q && (t.up === 'SUBSTRING' || t.up === 'SUBSTR') && op('(')) {
      i++;
      const args = [expr()];
      if (eat('FROM')) {
        args.push(expr());
        if (eat('FOR')) args.push(expr());
      } else {
        need(',');
        args.push(expr());
        if (eat(',')) args.push(expr());
      }
      need(')');
      return { k: 'call', fn: 'SUBSTRING', args, distinct: false };
    }
    if (!t.q && t.up === 'TRIM' && op('(')) {
      i++;
      let mode = null, chars = null, s;
      if (kw('LEADING') || kw('TRAILING') || kw('BOTH')) {
        mode = toks[i++].up;
        if (!kw('FROM')) chars = expr();
        need('FROM');
        s = expr();
      } else {
        const first = expr();
        if (eat('FROM')) { chars = first; s = expr(); }
        else { s = first; if (eat(',')) chars = expr(); }
      }
      need(')');
      return { k: 'call', fn: 'TRIM', args: [s], distinct: false, ...(mode ? { mode } : {}), ...(chars ? { chars } : {}) };
    }
    if (!t.q && (t.up === 'CAST' || t.up === 'TRY_CAST') && op('(')) {
      i++;
      const e = expr();
      need('AS');
      const type = toks[i++]?.v?.toUpperCase();
      if (!type) throw new Error(`${t.up} expects a type`);
      if (eat('(')) {
        while (i < toks.length && !op(')')) i++;
        need(')');
      }
      need(')');
      return { k: 'cast', e, type, ...(t.up === 'TRY_CAST' ? { try: true } : {}) };
    }
    if (!t.q && op('(')) {
      i++;
      let star = false, distinct = false;
      const args = [];
      if (eat('*')) star = true;
      else {
        distinct = eat('DISTINCT');
        if (!op(')')) do args.push(expr()); while (eat(','));
      }
      need(')');
      let withinGroup = null;
      if (kw('WITHIN') && kw('GROUP', 1) && peek(2)?.t === 'op' && peek(2).v === '(') {
        i += 3;
        need('ORDER');
        need('BY');
        const order = [];
        do {
          const e = expr();
          const desc = eat('DESC') ? true : (eat('ASC'), false);
          let nulls = null;
          if (eat('NULLS')) nulls = eat('FIRST') ? 'FIRST' : (need('LAST'), 'LAST');
          order.push({ e, desc, nulls });
        } while (eat(','));
        need(')');
        withinGroup = order;
      }
      // agg(x) FILTER (WHERE cond): the aggregate over the rows where cond is true.
      let filter = null, over = null;
      if (kw('FILTER') && toks[i + 1]?.t === 'op' && toks[i + 1].v === '(') {
        i += 2;
        need('WHERE');
        filter = expr();
        need(')');
      }
      // fn(...) OVER ([PARTITION BY ...] [ORDER BY ...] [ROWS|RANGE ...]): portable window expression.
      if (eat('OVER')) {
        if (t.up === 'AGG') throw new Error('AGG does not take an OVER clause');
        if (!eat('(')) throw new Error('a window must be written inline in OSSIE_SQL_2026');
        const part = [], order = [];
        let frame = null;
        if (eat('PARTITION')) {
          need('BY');
          do part.push(expr()); while (eat(','));
        }
        if (eat('ORDER')) {
          need('BY');
          do {
            const e = expr();
            const desc = eat('DESC') ? true : (eat('ASC'), false);
            let nulls = null;
            if (eat('NULLS')) nulls = eat('FIRST') ? 'FIRST' : (need('LAST'), 'LAST');
            order.push({ e, desc, nulls });
          } while (eat(','));
        }
        if (kw('GROUPS')) throw new Error('a window frame must use ROWS or RANGE');
        if (kw('ROWS') || kw('RANGE')) {
          const unit = toks[i++].up;
          // Check the bounds even for functions like ROW_NUMBER that ignore the frame.
          const bound = () => {
            if (eat('CURRENT')) { need('ROW'); return { current: true }; }
            const offset = eat('UNBOUNDED') ? null : expr();
            if (eat('PRECEDING')) return { offset, preceding: true };
            if (eat('FOLLOWING')) return { offset, preceding: false };
            throw new Error('a window frame offset needs PRECEDING or FOLLOWING');
          };
          const between = eat('BETWEEN');
          const start = bound();
          if (between) need('AND');
          frame = { unit, start, end: between ? bound() : { current: true } };
          if (kw('EXCLUDE')) throw new Error('EXCLUDE in a window frame is not part of OSSIE_SQL_2026');
        }
        need(')');
        over = { part, order, frame };
      }
      return { k: 'call', fn: t.up, args, distinct, ...(star ? { star } : {}), ...(withinGroup ? { withinGroup } : {}), ...(filter ? { filter } : {}), ...(over ? { over } : {}) };
    }
    const parts = [t.v];
    while (op('.') && toks[i + 1]?.t === 'id') { i++; parts.push(toks[i++].v); }
    return { k: 'id', parts };
  }
  const e = expr();
  if (i < toks.length) throw new Error(`unexpected ${toks[i].v}`);
  return e;
}

const daxTable = n => `'${String(n).replace(/'/g, "''")}'`;
const daxCol = (t, c) => `${daxTable(t)}[${String(c).replace(/]/g, ']]')}]`;
const daxStr = s => `"${String(s).replace(/"/g, '""')}"`;
const isZero = e => e?.k === 'num' && Number(e.v) === 0;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const unCast = e => (e?.k === 'cast' && (e.type === 'DOUBLE' || e.type === 'FLOAT') ? e.e : e);

// OSSIE_SQL_2026 TO_CHAR portable core format tokens -> DAX FORMAT expression.
const CHAR_TOKENS = ['YYYY', 'YY', 'MONTH', 'MON', 'MM', 'DAY', 'DY', 'DD', 'HH24', 'HH12', 'HH', 'MI', 'SS', 'AM', 'PM'];
const DAX_DATE_TOKEN = {
  YYYY: 'yyyy', YY: 'yy', MONTH: 'mmmm', MON: 'mmm', MM: 'mm',
  DAY: 'dddd', DY: 'ddd', DD: 'dd', HH24: 'hh', HH12: 'hh', HH: 'hh',
  MI: 'nn', SS: 'ss', AM: 'AM/PM', PM: 'AM/PM',
};
const escFmtLit = s => [...s].map(ch => (/[dmyhnswqcapt\\]/i.test(ch) ? `\\${ch}` : ch)).join('');
function toCharDax(d, fmt) {
  const segs = [];
  for (let i = 0; i < fmt.length;) {
    if (fmt[i] === '"') {
      const end = fmt.indexOf('"', i + 1);
      const lit = end < 0 ? fmt.slice(i + 1) : fmt.slice(i + 1, end);
      segs.push({ t: 'lit', v: lit });
      i = end < 0 ? fmt.length : end + 1;
      continue;
    }
    const rest = fmt.slice(i).toUpperCase();
    const tok = CHAR_TOKENS.find(k => rest.startsWith(k));
    if (tok) { segs.push({ t: 'tok', v: tok }); i += tok.length; }
    else { segs.push({ t: 'lit', v: fmt[i++] }); }
  }
  const hasAmPm = segs.some(s => s.t === 'tok' && (s.v === 'AM' || s.v === 'PM'));
  const has24 = segs.some(s => s.t === 'tok' && s.v === 'HH24');
  const has12 = segs.some(s => s.t === 'tok' && (s.v === 'HH12' || s.v === 'HH'));
  // Simple case: one FORMAT call when AM/PM agrees with the hour clock used.
  if (!(has24 && hasAmPm) && !(has12 && !hasAmPm)) {
    const pat = segs.map(s => (s.t === 'tok' ? DAX_DATE_TOKEN[s.v] : escFmtLit(s.v))).join('');
    return `FORMAT(${d}, ${daxStr(pat)})`;
  }
  // Mixed 24-hour with AM/PM, or 12-hour without AM/PM: emit conflicting hour tokens explicitly.
  const parts = [];
  let buf = '';
  const flush = () => { if (buf) { parts.push(`FORMAT(${d}, ${daxStr(buf)})`); buf = ''; } };
  for (const s of segs) {
    if (s.t === 'tok' && s.v === 'HH24' && hasAmPm) {
      flush();
      parts.push(`RIGHT("0" & HOUR(${d}), 2)`);
    } else if (s.t === 'tok' && (s.v === 'HH12' || s.v === 'HH') && !hasAmPm) {
      flush();
      parts.push(`RIGHT("0" & IF(MOD(HOUR(${d}), 12) = 0, 12, MOD(HOUR(${d}), 12)), 2)`);
    } else {
      buf += s.t === 'tok' ? DAX_DATE_TOKEN[s.v] : escFmtLit(s.v);
    }
  }
  flush();
  return parts.length === 1 ? parts[0] : `(${parts.join(' & ')})`;
}

// OSSIE_SQL_2026 TO_DATE / TO_TIMESTAMP with fixed-width portable format tokens -> ISO string -> DAX DATEVALUE/DATETIME.
const PARSE_TOKEN_LEN = { YYYY: 4, YY: 2, MON: 3, MM: 2, DD: 2, HH24: 2, HH12: 2, HH: 2, MI: 2, SS: 2, AM: 2, PM: 2 };
function parseDateFormatDax(s, fmt, withTime) {
  let pos = 1;
  let y, mo, day, h, mi, sec, is12 = false, apPos = null;
  const slice = (at, len) => `MID(${s}, ${at}, ${len})`;
  for (let i = 0; i < fmt.length;) {
    if (fmt[i] === '"') {
      const end = fmt.indexOf('"', i + 1);
      const lit = end < 0 ? fmt.slice(i + 1) : fmt.slice(i + 1, end);
      pos += lit.length;
      i = end < 0 ? fmt.length : end + 1;
      continue;
    }
    const rest = fmt.slice(i).toUpperCase();
    const tok = Object.keys(PARSE_TOKEN_LEN).find(k => rest.startsWith(k));
    if (!tok) { pos++; i++; continue; }
    const len = PARSE_TOKEN_LEN[tok];
    if (tok === 'YYYY') y = slice(pos, 4);
    else if (tok === 'YY') y = `("20" & ${slice(pos, 2)})`;
    else if (tok === 'MM') mo = slice(pos, 2);
    else if (tok === 'MON') mo = `SWITCH(UPPER(${slice(pos, 3)}), "JAN", "01", "FEB", "02", "MAR", "03", "APR", "04", "MAY", "05", "JUN", "06", "JUL", "07", "AUG", "08", "SEP", "09", "OCT", "10", "NOV", "11", "DEC", "12")`;
    else if (tok === 'DD') day = slice(pos, 2);
    else if (tok === 'HH24') { h = slice(pos, 2); is12 = false; }
    else if (tok === 'HH12' || tok === 'HH') { h = slice(pos, 2); is12 = true; }
    else if (tok === 'MI') mi = slice(pos, 2);
    else if (tok === 'SS') sec = slice(pos, 2);
    else if (tok === 'AM' || tok === 'PM') apPos = pos;
    pos += len;
    i += tok.length;
  }
  if (!y || !mo || !day) throw new Error(`date format '${fmt}'`);
  const isoDate = `(${y} & "-" & ${mo} & "-" & ${day})`;
  if (!withTime || (h == null && mi == null && sec == null)) return `DATEVALUE(${isoDate})`;
  let hh = h ?? '"00"';
  if (is12 && apPos != null) {
    const ap = `UPPER(${slice(apPos, 2)})`;
    hh = `IF(${ap} = "PM", SWITCH(${hh}, "01", "13", "02", "14", "03", "15", "04", "16", "05", "17", "06", "18", "07", "19", "08", "20", "09", "21", "10", "22", "11", "23", ${hh}), IF(${hh} = "12", "00", ${hh}))`;
  }
  return `CONVERT(${isoDate} & " " & ${hh} & ":" & ${mi ?? '"00"'} & ":" & ${sec ?? '"00"'}, DATETIME)`;
}

// `resolve(parts)`: the { table, column } an identifier names, or null. `metric(parts)`: the
// { dataset, name } of the dataset's metric AGG evaluates, or null. `keysOf(table)`: base key/data
// column names of `table` so window functions preserve row identity without circular dependencies.
// `winRel`: when set (e.g. '__base'), translates a post-aggregation windowed metric expression over
// the grouped base relation, recording every grouping column referenced in `requiredCols` and
// preserving SQL NULL propagation on +/-.
function toDax(root, resolve, metric = () => null, keysOf = () => [], { winRel = null } = {}) {
  const tables = new Set();
  const requiredCols = [];
  const reqSeen = new Set();
  let varSeq = 0;
  const col = e => {
    const c = e?.k === 'id' ? resolve(e.parts) : null;
    if (c) tables.add(c.table);
    return c;
  };
  // The table an expression's first column is in: the one an X function iterates.
  const firstTable = e => {
    if (e?.k === 'id') return col(e)?.table;
    for (const v of Object.values(e ?? {})) {
      if (v && typeof v === 'object') {
        const t = Array.isArray(v) ? v.map(firstTable).find(Boolean) : firstTable(v);
        if (t) return t;
      }
    }
    return null;
  };
  const AGG = { SUM: ['SUM', 'SUMX'], AVG: ['AVERAGE', 'AVERAGEX'], MIN: ['MIN', 'MINX'], MAX: ['MAX', 'MAXX'] };
  const STAT_AGG = {
    STDDEV: ['STDEV.S', 'STDEVX.S', true], STDDEV_SAMP: ['STDEV.S', 'STDEVX.S', true], STDDEV_POP: ['STDEV.P', 'STDEVX.P', false],
    VARIANCE: ['VAR.S', 'VARX.S', true], VAR_SAMP: ['VAR.S', 'VARX.S', true], VAR_POP: ['VAR.P', 'VARX.P', false],
  };
  // An aggregate's argument without its CAST to a double, which says nothing in DAX (a double
  // already, or an integer that AVERAGE makes one); but a fixed decimal's stays a CONVERT, as
  // DAX's aggregates of one are fixed decimals: AVG(CAST(sal AS DOUBLE)) is not AVERAGE(sal).
  const aggArg = a => (a?.k === 'cast' && (a.type === 'DOUBLE' || a.type === 'FLOAT') && a.e?.k === 'id' && col(a.e)?.type === 'Decimal' ? a : unCast(a));
  // Whether an expression is a fixed decimal in DAX: a Decimal field, its SUM, MIN or MAX, a
  // CAST to DECIMAL, and + or - of those and whole numbers.
  const isDec = e => {
    if (!e) return false;
    if (e.k === 'slot') return !!e.dec;
    if (e.k === 'id') return col(e)?.type === 'Decimal';
    if (e.k === 'call') return ['SUM', 'MIN', 'MAX'].includes(e.fn) && e.args.length === 1 && !e.distinct && !e.filter && isDec(e.args[0]);
    if (e.k === 'cast') return e.type === 'DECIMAL' || e.type === 'NUMERIC';
    if (e.k === 'neg') return isDec(e.e);
    const whole = x => isDec(x) || (x?.k === 'num' && /^\d+$/.test(x.v)) || (x?.k === 'id' && col(x)?.type === 'Integer');
    return e.k === 'bin' && (e.op === '+' || e.op === '-') && (isDec(e.l) || isDec(e.r)) && whole(e.l) && whole(e.r);
  };
  // Whether one is a decimal number (a double): times a fixed decimal, DAX rounds the product.
  const isDbl = e => (e?.k === 'num' && !/^\d+$/.test(e.v)) || (e?.k === 'id' && col(e)?.type === 'Float')
    || (e?.k === 'cast' && (e.type === 'DOUBLE' || e.type === 'FLOAT'));
  // A fixed decimal SQL divides or multiplies by a decimal number: a double first, as SQL's is
  // not rounded (DAX's would be, to four places).
  const asDouble = e => (isDec(e) ? `CONVERT(${dax(e)}, DOUBLE)` : null);
  // AVG of a fixed decimal is SQL's, a double not rounded: the average of its doubles.
  const avgArg = (fn, a) => {
    const x = aggArg(a);
    return fn === 'AVG' && ((x.k === 'id' && col(x)?.type === 'Decimal') || (x.k === 'slot' && x.dec)) ? { k: 'cast', e: x, type: 'DOUBLE' } : x;
  };
  // A metric's FILTER iterates the aggregate's input, not the dataset of its predicate.
  // RELATED resolves a dimension field from that row through the active relationships.
  let filterTable = null;
  function filtered(table, predicate, nonblank = null) {
    const source = daxTable(table);
    const keep = nonblank == null ? null : `NOT ISBLANK(${nonblank})`;
    if (!predicate) return keep ? `FILTER(${source}, ${keep})` : source;
    const outer = filterTable;
    filterTable = table;
    try {
      const condition = dax(predicate);
      return `FILTER(${source}, ${keep ? `(${condition}) && ${keep}` : condition})`;
    } finally { filterTable = outer; }
  }
  function count(e) {
    if (e?.k !== 'call' || e.fn !== 'COUNT') return null;
    if (e.star) return `COUNTROWS(${filtered(home(), e.filter)})`;
    const arg = unCast(e.args[0]);
    const c = arg?.k === 'id' ? col(arg) : null;
    if (c && !e.filter) {
      return e.distinct ? `DISTINCTCOUNTNOBLANK(${daxCol(c.table, c.column)})` : `COUNTA(${daxCol(c.table, c.column)})`;
    }
    const t = firstTable(arg) ?? (e.filter && firstTable(e.filter)) ?? home();
    const x = dax(arg);
    if (e.distinct) return `COUNTROWS(DISTINCT(SELECTCOLUMNS(${filtered(t, e.filter, x)}, "__v", ${x})))`;
    return `COUNTAX(${filtered(t, e.filter)}, ${x})`;
  }
  // COUNT(*) has no column to say its table: the dataset's, or the one other columns are in.
  let home = () => { throw new Error('COUNT(*) of a model-scoped metric names no dataset'); };
  const isConstNonNull = n => !!n && (n.k === 'num' || n.k === 'str' || n.k === 'bool' || n.k === 'date' || n.k === 'time' || (n.k === 'neg' && isConstNonNull(n.e)));
  // SQL NULL propagation: BLANK() if any argument is BLANK (DAX functions like MID, UPPER, LEN,
  // YEAR, EXP coerce BLANK() to "", 0, 1899 or 1).
  const nullGuard = (nodes, daxes, body) => {
    if (nodes.some(n => n?.k === 'null')) return 'BLANK()';
    const checks = [];
    for (let j = 0; j < nodes.length; j++) if (!isConstNonNull(nodes[j])) checks.push(`ISBLANK(${daxes[j]})`);
    return checks.length ? `IF(${checks.join(' || ')}, BLANK(), ${body})` : body;
  };
  // SQL remainder (% / MOD) keeps the sign of the dividend; DAX MOD keeps the sign of the divisor.
  const remainder = (a, b) => {
    const da = dax(a), db = dax(b);
    const m = `MOD(${da}, ${db})`;
    return nullGuard([a, b], [da, db], `IF(${m} <> 0 && SIGN(${m}) <> SIGN(${da}), ${m} - (${db}), ${m})`);
  };
  // An aggregate of no field: the name in it that is none, where it has one.
  const noField = (fn, arg) => { try { dax(arg); } catch (e) { return e; } return new Error(`${fn} reads no field`); };
  function dax(e) {
    switch (e.k) {
      case 'num': return e.v;
      case 'str': return daxStr(e.v);
      case 'neg': return `-${wrap(e.e)}`;
      case 'slot': return `[${e.id}]`;
      case 'id': {
        const c = col(e);
        if (!c) throw new Error(`no field ${e.parts.join('.')}`);
        if (winRel) {
          const k = `${lc(c.table)}\0${lc(c.column)}`;
          if (!reqSeen.has(k)) { reqSeen.add(k); requiredCols.push({ table: c.table, column: c.column }); }
        }
        const ref = daxCol(c.table, c.column);
        return filterTable && c.table !== filterTable ? `RELATED(${ref})` : ref;
      }
      case 'date': {
        const m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(e.v.trim());
        if (!m) throw new Error(`date literal ${e.v}`);
        const d = `DATE(${+m[1]}, ${+m[2]}, ${+m[3]})`;
        return m[4] != null ? `(${d} + TIME(${+m[4]}, ${+m[5]}, ${+(m[6] ?? 0)}))` : d;
      }
      case 'time': {
        const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(e.v.trim());
        if (!m) throw new Error(`time literal ${e.v}`);
        return `TIME(${+m[1]}, ${+m[2]}, ${+(m[3] ?? 0)})`;
      }
      case 'cast': {
        let out;
        if (e.type === 'DATE') {
          const x = dax(e.e);
          out = nullGuard([e.e], [x], `DATE(YEAR(${x}), MONTH(${x}), DAY(${x}))`);
        } else if (e.type === 'TIME') {
          const x = dax(e.e);
          out = nullGuard([e.e], [x], `TIMEVALUE(${x})`);
        } else {
          const to = {
            DOUBLE: 'DOUBLE', FLOAT: 'DOUBLE', REAL: 'DOUBLE',
            INTEGER: 'INTEGER', INT: 'INTEGER', BIGINT: 'INTEGER', SMALLINT: 'INTEGER', TINYINT: 'INTEGER',
            DECIMAL: 'CURRENCY', NUMERIC: 'CURRENCY',
            VARCHAR: 'STRING', STRING: 'STRING', CHAR: 'STRING', CHARACTER: 'STRING', TEXT: 'STRING',
            BOOLEAN: 'BOOLEAN', BOOL: 'BOOLEAN',
            TIMESTAMP: 'DATETIME', TIMESTAMP_NTZ: 'DATETIME', DATETIME: 'DATETIME',
          }[e.type];
          if (!to) throw new Error(`${e.try ? 'TRY_CAST' : 'CAST'} to ${e.type}`);
          out = `CONVERT(${dax(e.e)}, ${to})`;
        }
        return e.try ? `IFERROR(${out}, BLANK())` : out;
      }
      case 'call': {
        if (e.fn === 'METRIC') throw new Error('METRIC() is reserved in OSSIE_SQL_2026');
        // PERCENTILE_CONT(p) / PERCENTILE_DISC(p) WITHIN GROUP (ORDER BY expr [ASC|DESC]) [FILTER (WHERE ...)].
        if (e.withinGroup) {
          if ((e.fn === 'PERCENTILE_CONT' || e.fn === 'PERCENTILE_DISC') && e.args.length === 1 && e.withinGroup.length === 1 && !e.distinct && !e.over) {
            const ord = e.withinGroup[0], pNode = e.args[0], pDax = dax(pNode);
            const arg = unCast(ord.e), x = dax(arg);
            const c = arg.k === 'id' ? col(arg) : null;
            const t = c?.table ?? firstTable(arg) ?? (e.filter && firstTable(e.filter)) ?? home();
            const kept = filtered(t, e.filter, x);
            if (e.fn === 'PERCENTILE_CONT') {
              const pEff = ord.desc ? `(1 - (${pDax}))` : pDax;
              const body = c && !e.filter && !ord.desc
                ? `PERCENTILE.INC(${daxCol(c.table, c.column)}, ${pDax})`
                : `PERCENTILEX.INC(${kept}, ${x}, ${pEff})`;
              return nullGuard([pNode], [pDax], body);
            }
            const pick = ord.desc ? 'MINX' : 'MAXX', dir = ord.desc ? 'DESC' : 'ASC';
            const body = `(VAR __r = ${kept} RETURN ${pick}(TOPN(MAX(1, ISO.CEILING((${pDax}) * COUNTROWS(__r))), __r, ${x}, ${dir}), ${x}))`;
            return nullGuard([pNode], [pDax], body);
          }
          throw new Error(`${e.fn}() WITHIN GROUP (...)`);
        }
        // Window expression: fn(...) OVER ([PARTITION BY ...] [ORDER BY ...] [ROWS|RANGE ...]).
        if (e.over) {
          const { part, order, frame } = e.over;
          let rel;
          if (winRel) {
            for (const p of part) {
              if (p?.k !== 'id') throw new Error('window metric PARTITION BY requires a field reference');
            }
            rel = winRel;
          } else {
            const t = (e.args.length ? firstTable(e.args[0]) : null) ?? order.map(o => firstTable(o.e)).find(Boolean) ?? part.map(firstTable).find(Boolean) ?? home();
            const cols = [], seen = new Set();
            const addCol = ref => { if (!seen.has(ref)) { seen.add(ref); cols.push(ref); } };
            const collectCols = node => {
              if (!node || typeof node !== 'object') return;
              if (node.k === 'id') {
                const c = col(node);
                if (c && c.table === t) addCol(daxCol(c.table, c.column));
                return;
              }
              for (const v of Object.values(node)) {
                if (Array.isArray(v)) v.forEach(collectCols);
                else if (v && typeof v === 'object') collectCols(v);
              }
            };
            part.forEach(collectCols);
            order.forEach(o => collectCols(o.e));
            if (['LAG', 'LEAD', 'FIRST_VALUE', 'LAST_VALUE', 'NTH_VALUE'].includes(e.fn) || AGG[e.fn] || STAT_AGG[e.fn] || e.fn === 'COUNT' || e.fn === 'MEDIAN') {
              e.args.slice(0, 1).forEach(collectCols);
            }
            // Include base key/data columns so ALL(...) preserves row identity without referencing calculated columns.
            for (const k of keysOf(t)) addCol(daxCol(t, k));
            rel = cols.length ? `ALL(${cols.join(', ')})` : `ALL(${daxTable(t)})`;
          }
          // OSSIE_SQL_2026 window ORDER BY NULL placement (apache/ossie#587): explicit NULLS FIRST/LAST,
          // or NULL as largest value when omitted (LAST for ASC, FIRST for DESC).
          const nullsOf = o => o.nulls ?? (o.desc ? 'FIRST' : 'LAST');
          const mkOb = items => (items.length ? `ORDERBY(${items.map(o => `${dax(o.e)}, ${o.desc ? 'DESC' : 'ASC'} BLANKS ${nullsOf(o)}`).join(', ')})` : null);
          const ob = mkOb(order);
          const pb = part.length ? `PARTITIONBY(${part.map(dax).join(', ')})` : null;
          const clauses = [rel, ...(ob ? [ob] : []), ...(pb ? [pb] : [])].join(', ');
          const parseFrame = () => {
            if (!frame) return ['1, ABS', '0, REL'];
            const bound = b => {
              if (b.current) return '0, REL';
              if (!b.offset) return b.preceding ? '1, ABS' : '-1, ABS';
              if (b.offset.k !== 'num' || !/^\d+$/.test(b.offset.v)) throw new Error(`${frame.unit} window frame needs an integer offset`);
              return `${b.preceding ? -Number(b.offset.v) : Number(b.offset.v)}, REL`;
            };
            return [bound(frame.start), bound(frame.end)];
          };
          if (e.fn === 'LAG' || e.fn === 'LEAD') {
            if (e.args.length < 1 || e.args.length > 3 || !ob) throw new Error(`${e.fn}() OVER requires an expression and ORDER BY`);
            const step = e.args[1] ? Number(dax(e.args[1])) : 1;
            const delta = e.fn === 'LAG' ? -step : step;
            const off = `OFFSET(${delta}, ${clauses})`;
            const val = `MAXX(${off}, ${dax(e.args[0])})`;
            return e.args[2] ? `IF(ISEMPTY(${off}), ${dax(e.args[2])}, ${val})` : val;
          }
          if (e.fn === 'RANK' || e.fn === 'DENSE_RANK' || e.fn === 'ROW_NUMBER') {
            if (!ob) throw new Error(`${e.fn}() OVER requires ORDER BY`);
            const ties = e.fn === 'DENSE_RANK' ? 'DENSE' : 'SKIP';
            return e.fn === 'ROW_NUMBER' ? `ROWNUMBER(${clauses})` : `RANK(${ties}, ${clauses})`;
          }
          if (e.fn === 'NTILE' && e.args.length === 1 && !e.distinct) {
            if (!ob) throw new Error('NTILE() OVER requires ORDER BY');
            const b = dax(e.args[0]);
            return `(VAR __b = ${b} VAR __rn = ROWNUMBER(${clauses}) VAR __cnt = COUNTROWS(WINDOW(1, ABS, -1, ABS, ${clauses})) VAR __q = INT(__cnt / __b) VAR __r = MOD(__cnt, __b) RETURN IF(__rn <= __r * (__q + 1), INT((__rn - 1) / (__q + 1)) + 1, __r + INT(DIVIDE(__rn - 1 - __r * (__q + 1), __q)) + 1))`;
          }
          if (e.fn === 'PERCENT_RANK' && e.args.length === 0) {
            if (!ob) throw new Error('PERCENT_RANK() OVER requires ORDER BY');
            return `(VAR __cnt = COUNTROWS(WINDOW(1, ABS, -1, ABS, ${clauses})) RETURN IF(__cnt <= 1, 0, DIVIDE(RANK(SKIP, ${clauses}) - 1, __cnt - 1)))`;
          }
          if (e.fn === 'CUME_DIST' && e.args.length === 0) {
            if (!ob) throw new Error('CUME_DIST() OVER requires ORDER BY');
            const revOb = mkOb(order.map(o => ({ ...o, desc: !o.desc, nulls: nullsOf(o) === 'FIRST' ? 'LAST' : 'FIRST' })));
            const revClauses = [rel, revOb, ...(pb ? [pb] : [])].join(', ');
            return `(VAR __cnt = COUNTROWS(WINDOW(1, ABS, -1, ABS, ${clauses})) RETURN DIVIDE(__cnt - RANK(SKIP, ${revClauses}) + 1, __cnt))`;
          }
          if ((e.fn === 'FIRST_VALUE' || e.fn === 'LAST_VALUE') && e.args.length === 1 && !e.distinct) {
            const pos = e.fn === 'FIRST_VALUE' ? 1 : -1;
            const x = dax(e.args[0]);
            if (!ob) return `MAXX(INDEX(${pos}, ${clauses}), ${x})`;
            const [fromPos, toPos] = parseFrame();
            if ((pos === 1 && fromPos === '1, ABS') || (pos === -1 && toPos === '-1, ABS')) {
              return `MAXX(INDEX(${pos}, ${clauses}), ${x})`;
            }
            return `MAXX(INDEX(${pos}, WINDOW(${fromPos}, ${toPos}, ${clauses}), ${ob}), ${x})`;
          }
          if (e.fn === 'NTH_VALUE' && e.args.length === 2 && !e.distinct) {
            const x = dax(e.args[0]), nDax = dax(e.args[1]);
            if (!ob) return nullGuard([e.args[1]], [nDax], `MAXX(INDEX(${nDax}, ${clauses}), ${x})`);
            const [fromPos, toPos] = parseFrame();
            const inner = fromPos === '1, ABS' && toPos === '-1, ABS'
              ? `MAXX(INDEX(${nDax}, ${clauses}), ${x})`
              : `MAXX(INDEX(${nDax}, WINDOW(${fromPos}, ${toPos}, ${clauses}), ${ob}), ${x})`;
            return nullGuard([e.args[1]], [nDax], inner);
          }
          const winTable = ob ? `WINDOW(${parseFrame().join(', ')}, ${clauses})`
            : part.length ? `WINDOW(1, ABS, -1, ABS, ${clauses})`
            : rel;
          const names = AGG[e.fn] ?? (e.fn === 'COUNT' && !e.distinct ? ['COUNT', e.star ? 'COUNTROWS' : 'COUNTAX'] : null);
          if (names && !e.distinct) {
            if (e.fn === 'COUNT' && e.star) return `COUNTROWS(${winTable})`;
            return `${names[1]}(${winTable}, ${dax(e.fn === 'COUNT' ? unCast(e.args[0]) : avgArg(e.fn, e.args[0]))})`;
          }
          const stat = STAT_AGG[e.fn];
          if ((stat || e.fn === 'MEDIAN') && e.args.length === 1 && !e.distinct) {
            const x = dax(unCast(e.args[0]));
            if (stat) {
              return stat[2] ? `(VAR __w = ${winTable} RETURN IF(COUNTAX(__w, ${x}) < 2, BLANK(), ${stat[1]}(__w, ${x})))` : `${stat[1]}(${winTable}, ${x})`;
            }
            return `MEDIANX(FILTER(${winTable}, NOT ISBLANK(${x})), ${x})`;
          }
          throw new Error(`${e.fn}() OVER (...)`);
        }
        // agg(x) FILTER (WHERE cond): its X form over the rows of its table that cond keeps.
        if (e.filter) {
          if (e.fn === 'COUNT') return count(e);
          if (e.fn === 'APPROX_COUNT_DISTINCT' && e.args.length === 1 && !e.distinct) {
            const arg = unCast(e.args[0]), x = dax(arg);
            const t = firstTable(arg) ?? firstTable(e.filter) ?? home();
            return `COUNTROWS(DISTINCT(SELECTCOLUMNS(${filtered(t, e.filter, x)}, "__v", ${x})))`;
          }
          if (e.fn === 'APPROX_PERCENTILE' && e.args.length === 2 && !e.distinct) {
            const arg = unCast(e.args[0]), x = dax(arg), pDax = dax(e.args[1]);
            const t = firstTable(arg) ?? firstTable(e.filter) ?? home();
            return nullGuard([e.args[1]], [pDax], `PERCENTILEX.INC(${filtered(t, e.filter, x)}, ${x}, ${pDax})`);
          }
          const names = AGG[e.fn], stat = STAT_AGG[e.fn];
          if ((names || stat || e.fn === 'MEDIAN') && e.args.length === 1) {
            const arg = names ? avgArg(e.fn, e.args[0]) : unCast(e.args[0]);
            const t = firstTable(arg) ?? firstTable(e.filter) ?? home();
            const x = dax(arg);
            if (e.distinct) {
              const dist = `DISTINCT(SELECTCOLUMNS(${filtered(t, e.filter, x)}, "__v", ${x}))`;
              if (names) return `${names[1]}(${dist}, [__v])`;
              if (stat) return stat[2] ? `(VAR __d = ${dist} RETURN IF(COUNTROWS(__d) < 2, BLANK(), ${stat[1]}(__d, [__v])))` : `${stat[1]}(${dist}, [__v])`;
              return `MEDIANX(${dist}, [__v])`;
            }
            const rows = filtered(t, e.filter, e.fn === 'MEDIAN' ? x : null);
            if (names) return `${names[1]}(${rows}, ${x})`;
            if (stat) return stat[2] ? `(VAR __r = ${rows} RETURN IF(COUNTAX(__r, ${x}) < 2, BLANK(), ${stat[1]}(__r, ${x})))` : `${stat[1]}(${rows}, ${x})`;
            return `MEDIANX(${rows}, ${x})`;
          }
          throw new Error(`${e.fn}(${e.distinct ? 'DISTINCT ' : ''}...) FILTER (WHERE ...)`);
        }
        // Dates, blank where SQL's are NULL (DAX's YEAR of a blank is 1899).
        const datePart = (part, arg) => {
          const d = dax(arg);
          // OSSIE_SQL_2026 DAYOFWEEK is ISO 8601 (Monday=1 .. Sunday=7, apache/ossie#848).
          if (part === 'DAYOFWEEK') return nullGuard([arg], [d], `WEEKDAY(${d}, 2)`);
          if (part === 'DAYOFYEAR') return nullGuard([arg], [d], `DATEDIFF(DATE(YEAR(${d}), 1, 1), ${d}, DAY) + 1`);
          if (part === 'WEEK') return nullGuard([arg], [d], `WEEKNUM(${d}, 21)`);
          if (part === 'MILLISECOND') return nullGuard([arg], [d], `INT((((${d}) - DATE(YEAR(${d}), MONTH(${d}), DAY(${d}))) * 86400 - (HOUR(${d}) * 3600 + MINUTE(${d}) * 60 + SECOND(${d}))) * 1000 + 0.5)`);
          if (['YEAR', 'QUARTER', 'MONTH', 'DAY', 'HOUR', 'MINUTE', 'SECOND'].includes(part)) return nullGuard([arg], [d], `${part}(${d})`);
          throw new Error(`date part ${part}`);
        };
        if (['YEAR', 'QUARTER', 'MONTH', 'DAY', 'HOUR', 'MINUTE', 'SECOND', 'DAYOFWEEK', 'DAYOFYEAR', 'WEEK', 'MILLISECOND'].includes(e.fn) && e.args.length === 1 && !e.distinct) {
          return datePart(e.fn, e.args[0]);
        }
        if ((e.fn === 'EXTRACT' || e.fn === 'DATE_PART') && e.args.length === 2 && !e.distinct && e.args[0].k === 'str') {
          return datePart(e.args[0].v.toUpperCase(), e.args[1]);
        }
        if (e.fn === 'DATE_TRUNC' && e.args.length === 2 && !e.distinct && e.args[0].k === 'str') {
          const d = dax(e.args[1]), unit = e.args[0].v.toLowerCase();
          const start = {
            year: `DATE(YEAR(${d}), 1, 1)`,
            quarter: `DATE(YEAR(${d}), (QUARTER(${d}) - 1) * 3 + 1, 1)`,
            month: `DATE(YEAR(${d}), MONTH(${d}), 1)`,
            week: `(DATE(YEAR(${d}), MONTH(${d}), DAY(${d})) - (WEEKDAY(${d}, 2) - 1))`,
            day: `DATE(YEAR(${d}), MONTH(${d}), DAY(${d}))`,
            hour: `(DATE(YEAR(${d}), MONTH(${d}), DAY(${d})) + TIME(HOUR(${d}), 0, 0))`,
            minute: `(DATE(YEAR(${d}), MONTH(${d}), DAY(${d})) + TIME(HOUR(${d}), MINUTE(${d}), 0))`,
            second: `(DATE(YEAR(${d}), MONTH(${d}), DAY(${d})) + TIME(HOUR(${d}), MINUTE(${d}), SECOND(${d})))`,
          }[unit];
          if (!start) throw new Error(`DATE_TRUNC('${e.args[0].v}', ...)`);
          return nullGuard([e.args[1]], [d], start);
        }
        if (e.fn === 'DATEDIFF' && e.args.length === 3 && !e.distinct
          && ((e.args[0].k === 'id' && e.args[0].parts.length === 1) || e.args[0].k === 'str')) {
          const unit = (e.args[0].k === 'str' ? e.args[0].v : e.args[0].parts[0]).toUpperCase();
          if (!['DAY', 'WEEK', 'MONTH', 'QUARTER', 'YEAR', 'HOUR', 'MINUTE', 'SECOND'].includes(unit)) throw new Error(`DATEDIFF(${unit}, ...)`);
          const a = dax(e.args[1]), b = dax(e.args[2]);
          // OSSIE_SQL_2026 DATEDIFF counts boundaries crossed; week boundaries are Monday-start
          // (DATE_TRUNC('week', ...), apache/ossie#816), whereas DAX WEEK starts Sunday.
          if (unit === 'WEEK') return nullGuard([e.args[1], e.args[2]], [a, b], `DATEDIFF((${a}) - 1, (${b}) - 1, WEEK)`);
          return nullGuard([e.args[1], e.args[2]], [a, b], `DATEDIFF(${a}, ${b}, ${unit})`);
        }
        // (A source column no field declares, given a day added to: a date, its type not known otherwise.)
        if (e.fn === 'DATEADD' && e.args[2]?.k === 'id') resolve(e.args[2].parts, 'dateTime');
        if (e.fn === 'DATEADD' && e.args.length === 3 && !e.distinct
          && ((e.args[0].k === 'id' && e.args[0].parts.length === 1) || e.args[0].k === 'str')) {
          const unit = (e.args[0].k === 'str' ? e.args[0].v : e.args[0].parts[0]).toUpperCase();
          const n = dax(e.args[1]), d = dax(e.args[2]);
          const shifted = {
            DAY: `((${d}) + (${n}))`,
            WEEK: `((${d}) + (${n}) * 7)`,
            MONTH: `EDATE(${d}, ${n})`,
            QUARTER: `EDATE(${d}, (${n}) * 3)`,
            YEAR: `EDATE(${d}, (${n}) * 12)`,
            HOUR: `((${d}) + (${n}) / 24)`,
            MINUTE: `((${d}) + (${n}) / 1440)`,
            SECOND: `((${d}) + (${n}) / 86400)`,
          }[unit];
          if (!shifted) throw new Error(`DATEADD(${unit}, ...)`);
          return nullGuard([e.args[1], e.args[2]], [n, d], shifted);
        }
        if (e.fn === 'CURRENT_DATE' && e.args.length === 0 && !e.distinct) return 'TODAY()';
        if (e.fn === 'CURRENT_TIMESTAMP' && e.args.length === 0 && !e.distinct) return 'NOW()';
        if (e.fn === 'CURRENT_TIME' && e.args.length === 0 && !e.distinct) return 'TIME(HOUR(NOW()), MINUTE(NOW()), SECOND(NOW()))';
        if (e.fn === 'TO_DATE' && e.args.length === 1 && !e.distinct) {
          const x = dax(e.args[0]);
          return nullGuard(e.args, [x], `DATEVALUE(${x})`);
        }
        if (e.fn === 'TO_DATE' && e.args.length === 2 && !e.distinct && e.args[1].k === 'str') {
          const x = dax(e.args[0]);
          return nullGuard([e.args[0]], [x], parseDateFormatDax(x, e.args[1].v, false));
        }
        if (e.fn === 'TO_TIMESTAMP' && e.args.length === 1 && !e.distinct) {
          const x = dax(e.args[0]);
          return nullGuard(e.args, [x], `CONVERT(${x}, DATETIME)`);
        }
        if (e.fn === 'TO_TIMESTAMP' && e.args.length === 2 && !e.distinct && e.args[1].k === 'str') {
          const x = dax(e.args[0]);
          return nullGuard([e.args[0]], [x], parseDateFormatDax(x, e.args[1].v, true));
        }
        if (e.fn === 'TO_CHAR' && e.args.length === 2 && !e.distinct && e.args[1].k === 'str') {
          const x = dax(e.args[0]);
          return nullGuard([e.args[0]], [x], toCharDax(x, e.args[1].v));
        }
        // String functions (OSSIE_SQL_2026), preserving SQL NULL propagation.
        if (e.fn === 'SUBSTRING' && (e.args.length === 2 || e.args.length === 3) && !e.distinct) {
          const xs = e.args.map(dax);
          const len = xs[2] ?? `LEN(${xs[0]})`;
          return nullGuard(e.args, xs, `MID(${xs[0]}, ${xs[1]}, ${len})`);
        }
        if ((e.fn === 'UPPER' || e.fn === 'LOWER') && e.args.length === 1 && !e.distinct) {
          const x = dax(e.args[0]);
          return nullGuard(e.args, [x], `${e.fn}(${x})`);
        }
        if (['LENGTH', 'CHAR_LENGTH', 'CHARACTER_LENGTH', 'LEN'].includes(e.fn) && e.args.length === 1 && !e.distinct) {
          const x = dax(e.args[0]);
          return nullGuard(e.args, [x], `LEN(${x})`);
        }
        if (e.fn === 'TRIM' && e.args.length === 1 && !e.distinct) {
          const fn = e.mode === 'LEADING' ? 'SQL.LTRIM' : e.mode === 'TRAILING' ? 'SQL.RTRIM' : 'SQL.TRIM';
          const nodes = e.chars ? [e.args[0], e.chars] : [e.args[0]];
          const xs = nodes.map(dax);
          return nullGuard(nodes, xs, `${fn}(${xs.join(', ')})`);
        }
        if ((e.fn === 'LTRIM' || e.fn === 'RTRIM') && (e.args.length === 1 || e.args.length === 2) && !e.distinct) {
          const xs = e.args.map(dax);
          return nullGuard(e.args, xs, `SQL.${e.fn}(${xs.join(', ')})`);
        }
        if ((e.fn === 'LEFT' || e.fn === 'RIGHT') && e.args.length === 2 && !e.distinct) {
          const xs = e.args.map(dax);
          return nullGuard(e.args, xs, `${e.fn}(${xs[0]}, ${xs[1]})`);
        }
        if (e.fn === 'REPLACE' && e.args.length === 3 && !e.distinct) {
          const xs = e.args.map(dax);
          return nullGuard(e.args, xs, `SUBSTITUTE(${xs[0]}, ${xs[1]}, ${xs[2]})`);
        }
        if (e.fn === 'SPLIT_PART' && e.args.length === 3 && !e.distinct) {
          const [sNode, dNode, pNode] = e.args;
          const [s, d, p] = e.args.map(dax);
          if (dNode.k === 'str' && dNode.v === '') return nullGuard(e.args, [s, d, p], `IF(${p} = 1, ${s}, "")`);
          const isPipe = dNode.k === 'str' && dNode.v === '|';
          const norm = isPipe ? s : `SUBSTITUTE(SUBSTITUTE(${s}, "|", "\u0001"), ${d}, "|")`;
          const unesc = v => (isPipe ? v : `SUBSTITUTE(${v}, "\u0001", "|")`);
          let picked;
          if (pNode.k === 'num' && Number(pNode.v) > 0) picked = `COALESCE(${unesc(`PATHITEM(${norm}, ${p})`)}, "")`;
          else if (pNode.k === 'neg' && pNode.e.k === 'num' && Number(pNode.e.v) > 0) picked = `COALESCE(${unesc(`PATHITEMREVERSE(${norm}, ${pNode.e.v})`)}, "")`;
          else picked = `IF(${p} = 0, "", COALESCE(${unesc(`IF(${p} > 0, PATHITEM(${norm}, ${p}), PATHITEMREVERSE(${norm}, -(${p})))`)}, ""))`;
          return nullGuard(e.args, [s, d, p], picked);
        }
        if (e.fn === 'REGEXP_LIKE' && e.args.length === 2 && !e.distinct) {
          const xs = e.args.map(dax);
          return nullGuard(e.args, xs, `SQL.REGEXP_LIKE(${xs[0]}, ${xs[1]})`);
        }
        if (e.fn === 'REGEXP_EXTRACT' && e.args.length === 2 && !e.distinct) {
          const xs = e.args.map(dax);
          return nullGuard(e.args, xs, `SQL.REGEXP_EXTRACT(${xs[0]}, ${xs[1]})`);
        }
        if (e.fn === 'REGEXP_REPLACE' && e.args.length === 3 && !e.distinct) {
          const xs = e.args.map(dax);
          return nullGuard(e.args, xs, `SQL.REGEXP_REPLACE(${xs[0]}, ${xs[1]}, ${xs[2]})`);
        }
        if (e.fn === 'REGEXP_COUNT' && e.args.length === 2 && !e.distinct) {
          const xs = e.args.map(dax);
          return nullGuard(e.args, xs, `SQL.REGEXP_COUNT(${xs[0]}, ${xs[1]})`);
        }
        if (e.fn === 'CONCAT' && e.args.length >= 1 && !e.distinct) {
          return e.args.length === 1 ? `(${dax(e.args[0])} & "")` : `(${e.args.map(wrap).join(' & ')})`;
        }
        if ((e.fn === 'POSITION' || e.fn === 'CHARINDEX') && e.args.length === 2 && !e.distinct) {
          const xs = e.args.map(dax);
          return nullGuard(e.args, xs, `FIND(${xs[0]}, ${xs[1]}, 1, 0)`);
        }
        if (e.fn === 'CONTAINS' && e.args.length === 2 && !e.distinct) {
          const xs = e.args.map(dax);
          return nullGuard(e.args, xs, `CONTAINSSTRINGEXACT(${xs[0]}, ${xs[1]})`);
        }
        if ((e.fn === 'STARTSWITH' || e.fn === 'ENDSWITH') && e.args.length === 2 && !e.distinct) {
          const xs = e.args.map(dax);
          const fn = e.fn === 'STARTSWITH' ? 'LEFT' : 'RIGHT';
          return nullGuard(e.args, xs, `EXACT(${fn}(${xs[0]}, LEN(${xs[1]})), ${xs[1]})`);
        }
        // Conditional & null-handling functions (OSSIE_SQL_2026).
        if (e.fn === 'COALESCE' && e.args.length >= 1 && !e.distinct) {
          return e.args.length === 1 ? dax(e.args[0]) : `COALESCE(${e.args.map(dax).join(', ')})`;
        }
        if ((e.fn === 'IFNULL' || e.fn === 'NVL') && e.args.length === 2 && !e.distinct) {
          return `COALESCE(${dax(e.args[0])}, ${dax(e.args[1])})`;
        }
        if (e.fn === 'NVL2' && e.args.length === 3 && !e.distinct) {
          return `IF(ISBLANK(${dax(e.args[0])}), ${dax(e.args[2])}, ${dax(e.args[1])})`;
        }
        if (e.fn === 'ZEROIFNULL' && e.args.length === 1 && !e.distinct) {
          return `COALESCE(${dax(e.args[0])}, 0)`;
        }
        if (e.fn === 'NULLIFZERO' && e.args.length === 1 && !e.distinct) {
          const x = dax(e.args[0]);
          return `IF(${x} = 0, BLANK(), ${x})`;
        }
        if ((e.fn === 'IF' || e.fn === 'IFF') && (e.args.length === 2 || e.args.length === 3) && !e.distinct) {
          return `IF(${dax(e.args[0])}, ${dax(e.args[1])}${e.args[2] ? `, ${dax(e.args[2])}` : ''})`;
        }
        // Math functions (OSSIE_SQL_2026).
        if (['ABS', 'SIGN', 'SQRT', 'EXP', 'LN', 'LOG10'].includes(e.fn) && e.args.length === 1 && !e.distinct) {
          const x = dax(e.args[0]);
          return nullGuard(e.args, [x], `${e.fn}(${x})`);
        }
        if (e.fn === 'FLOOR' && e.args.length === 1 && !e.distinct) {
          const x = dax(e.args[0]);
          return nullGuard(e.args, [x], `INT(${x})`);
        }
        if ((e.fn === 'CEIL' || e.fn === 'CEILING') && e.args.length === 1 && !e.distinct) {
          const x = dax(e.args[0]);
          return nullGuard(e.args, [x], `ISO.CEILING(${x})`);
        }
        if ((e.fn === 'TRUNC' || e.fn === 'TRUNCATE') && (e.args.length === 1 || e.args.length === 2) && !e.distinct) {
          const xs = e.args.map(dax);
          return nullGuard(e.args, xs, `TRUNC(${xs[0]}${xs[1] != null ? `, ${xs[1]}` : ''})`);
        }
        if (e.fn === 'MOD' && e.args.length === 2 && !e.distinct) return remainder(e.args[0], e.args[1]);
        if ((e.fn === 'POWER' || e.fn === 'POW') && e.args.length === 2 && !e.distinct) {
          const xs = e.args.map(dax);
          return nullGuard(e.args, xs, `POWER(${xs[0]}, ${xs[1]})`);
        }
        if (e.fn === 'LOG' && e.args.length === 2 && !e.distinct) {
          const xs = e.args.map(dax);
          return nullGuard(e.args, xs, `LOG(${xs[1]}, ${xs[0]})`);
        }
        if (e.fn === 'PI' && e.args.length === 0 && !e.distinct) return 'PI()';
        // Trigonometric functions (OSSIE_SQL_2026).
        if (['SIN', 'COS', 'TAN', 'ASIN', 'ACOS', 'ATAN', 'RADIANS', 'DEGREES'].includes(e.fn) && e.args.length === 1 && !e.distinct) {
          const x = dax(e.args[0]);
          return nullGuard(e.args, [x], `${e.fn}(${x})`);
        }
        if (e.fn === 'ATAN2' && e.args.length === 2 && !e.distinct) {
          const [y, x] = e.args.map(dax);
          return nullGuard(e.args, [y, x], `(VAR __y = ${y} VAR __x = ${x} RETURN IF(__x > 0, ATAN(__y / __x), IF(__x < 0 && __y >= 0, ATAN(__y / __x) + PI(), IF(__x < 0 && __y < 0, ATAN(__y / __x) - PI(), IF(__y > 0, PI() / 2, IF(__y < 0, -PI() / 2, 0))))))`);
        }
        // SQL:2023 feature T054 (apache/ossie#933): GREATEST/LEAST return NULL if any argument is NULL.
        if ((e.fn === 'GREATEST' || e.fn === 'LEAST') && e.args.length >= 2 && !e.distinct) {
          const fn = e.fn === 'GREATEST' ? 'MAX' : 'MIN';
          const xs = e.args.map(dax);
          return nullGuard(e.args, xs, xs.reduce((a, b) => `${fn}(${a}, ${b})`));
        }
        if (e.fn === 'COUNT') return count(e);
        if (e.fn === 'NULLIF' && e.args.length === 2 && isZero(e.args[1])) {
          const a = e.args[0];
          const c = count(a);
          if (c) return c;
          // COUNT(DISTINCT f) + MAX(CASE WHEN f IS NULL THEN 1 ELSE 0 END): DISTINCTCOUNT.
          if (a.k === 'bin' && a.op === '+' && a.l.k === 'call' && a.l.fn === 'COUNT' && a.l.distinct
            && a.r.k === 'call' && a.r.fn === 'MAX' && a.r.args[0]?.k === 'case') {
            const w = a.r.args[0];
            const [{ when, then }] = w.whens;
            if (w.whens.length === 1 && when.k === 'isnull' && !when.not && same(when.e, a.l.args[0])
              && then.k === 'num' && Number(then.v) === 1 && isZero(w.else)) {
              const c2 = col(a.l.args[0]);
              if (c2) return `DISTINCTCOUNT(${daxCol(c2.table, c2.column)})`;
            }
          }
          return `IF(${dax(a)} = 0, BLANK(), ${dax(a)})`;
        }
        if (e.fn === 'NULLIF' && e.args.length === 2 && !e.distinct) {
          const a = dax(e.args[0]), b = dax(e.args[1]);
          return `IF(${a} == ${b}, BLANK(), ${a})`;
        }
        if (e.fn === 'AGG') {
          const m = e.args.length === 1 && !e.distinct && e.args[0].k === 'id' ? metric(e.args[0].parts) : null;
          if (!m) throw new Error('AGG evaluates one dataset.metric, in a model-scoped metric');
          tables.add(m.dataset);
          return `[${String(m.name).replace(/]/g, ']]')}]`;
        }
        // ROUND(.., 4) of what DAX rounds so itself: DAX's fixed decimal. ROUND(AVG(x), 4) is
        // AVERAGE(x); ROUND(x / n, 4), ROUND(x / NULLIF(y, 0), 4) and ROUND(x * 1.5, 4) are
        // x / n, DIVIDE(x, y) and x * 1.5, of a fixed decimal x.
        if (e.fn === 'ROUND' && !e.distinct && e.args.length === 2 && e.args[1].k === 'num' && e.args[1].v === '4') {
          const a = e.args[0];
          if (a.k === 'call' && a.fn === 'AVG' && a.args.length === 1 && !a.distinct) {
            const x = aggArg(a.args[0]);
            const c = x.k === 'id' && col(x)?.type === 'Decimal' ? col(x) : null;
            if (c && !a.filter) return `AVERAGE(${daxCol(c.table, c.column)})`;
            if (c) return `AVERAGEX(${filtered(c.table, a.filter)}, ${daxCol(c.table, c.column)})`;
          }
          if (a.k === 'bin' && a.op === '/' && isDec(unCast(a.l))) {
            const l = unCast(a.l);
            if (a.r.k === 'num' && !isZero(a.r)) return `${wrap(l)} / ${a.r.v}`;
            if (a.r.k === 'call' && a.r.fn === 'NULLIF' && a.r.args.length === 2 && isZero(a.r.args[1])) return `DIVIDE(${dax(l)}, ${dax(a.r.args[0])})`;
          }
          if (a.k === 'bin' && a.op === '*' && ((isDec(a.l) && isDbl(a.r)) || (isDbl(a.l) && isDec(a.r)))) return `${wrap(unCast(a.l))} * ${wrap(unCast(a.r))}`;
        }
        if (e.fn === 'ROUND' && !e.distinct && (e.args.length === 1 || e.args.length === 2)) {
          return `ROUND(${dax(e.args[0])}, ${e.args[1] ? dax(e.args[1]) : '0'})`;
        }
        if (e.fn === 'APPROX_COUNT_DISTINCT' && e.args.length === 1 && !e.distinct) {
          const arg = unCast(e.args[0]), c = arg.k === 'id' ? col(arg) : null;
          if (c) return `APPROXIMATEDISTINCTCOUNT(${daxCol(c.table, c.column)})`;
          const t = firstTable(arg) ?? home(), x = dax(arg);
          return `COUNTROWS(DISTINCT(SELECTCOLUMNS(FILTER(${daxTable(t)}, NOT ISBLANK(${x})), "__v", ${x})))`;
        }
        if (e.fn === 'APPROX_PERCENTILE' && e.args.length === 2 && !e.distinct) {
          const arg = unCast(e.args[0]), c = arg.k === 'id' ? col(arg) : null, pDax = dax(e.args[1]);
          const body = c ? `PERCENTILE.INC(${daxCol(c.table, c.column)}, ${pDax})`
            : `PERCENTILEX.INC(FILTER(${daxTable(firstTable(arg) ?? home())}, NOT ISBLANK(${dax(arg)})), ${dax(arg)}, ${pDax})`;
          return nullGuard([e.args[1]], [pDax], body);
        }
        const stat = STAT_AGG[e.fn];
        if ((stat || e.fn === 'MEDIAN') && e.args.length === 1) {
          const arg = unCast(e.args[0]), c = arg.k === 'id' ? col(arg) : null;
          const t = c?.table ?? firstTable(arg) ?? home(), x = dax(arg);
          if (e.distinct) {
            const dist = `DISTINCT(SELECTCOLUMNS(FILTER(${daxTable(t)}, NOT ISBLANK(${x})), "__v", ${x}))`;
            if (stat) return stat[2] ? `(VAR __d = ${dist} RETURN IF(COUNTROWS(__d) < 2, BLANK(), ${stat[1]}(__d, [__v])))` : `${stat[1]}(${dist}, [__v])`;
            return `MEDIANX(${dist}, [__v])`;
          }
          if (stat) {
            if (c) return stat[2] ? `IF(COUNTA(${daxCol(c.table, c.column)}) < 2, BLANK(), ${stat[0]}(${daxCol(c.table, c.column)}))` : `${stat[0]}(${daxCol(c.table, c.column)})`;
            return stat[2] ? `IF(COUNTAX(${daxTable(t)}, ${x}) < 2, BLANK(), ${stat[1]}(${daxTable(t)}, ${x}))` : `${stat[1]}(${daxTable(t)}, ${x})`;
          }
          return c ? `MEDIAN(${daxCol(c.table, c.column)})` : `MEDIANX(FILTER(${daxTable(t)}, NOT ISBLANK(${x})), ${x})`;
        }
        const names = AGG[e.fn];
        if (names && e.args.length === 1) {
          const arg = avgArg(e.fn, e.args[0]);
          const c = arg.k === 'id' ? col(arg) : null;
          if (e.distinct) {
            const t = c?.table ?? firstTable(arg);
            if (!t) throw noField(e.fn, arg);
            const x = dax(arg);
            return `${names[1]}(DISTINCT(SELECTCOLUMNS(FILTER(${daxTable(t)}, NOT ISBLANK(${x})), "__v", ${x})), [__v])`;
          }
          if (c) return `${names[0]}(${daxCol(c.table, c.column)})`;
          const t = firstTable(arg);
          if (!t) throw noField(e.fn, arg);
          return `${names[1]}(${daxTable(t)}, ${dax(arg)})`;
        }
        throw new Error(`${e.fn}()`);
      }
      case 'bin': {
        // a / NULLIF(b, 0), and a / b: DIVIDE; a / 12 stays a division.
        if (e.op === '/') {
          const l = unCast(e.l), ld = asDouble(l);
          if (e.r.k === 'call' && e.r.fn === 'NULLIF' && e.r.args.length === 2 && isZero(e.r.args[1])) return `DIVIDE(${ld ?? dax(l)}, ${dax(e.r.args[0])})`;
          if (e.r.k === 'num' && !isZero(e.r)) return `${ld ?? wrap(l)} / ${e.r.v}`;
          return `DIVIDE(${ld ?? dax(l)}, ${dax(e.r)})`;
        }
        if (e.op === '%') return remainder(e.l, e.r);
        if (e.op === '||') {
          const dl = dax(e.l), dr = dax(e.r);
          return nullGuard([e.l, e.r], [dl, dr], `(${wrap(e.l)} & ${wrap(e.r)})`);
        }
        if (e.op === '*' && ((isDec(e.l) && isDbl(e.r)) || (isDbl(e.l) && isDec(e.r)))) {
          return `${asDouble(e.l) ?? wrap(e.l)} * ${asDouble(e.r) ?? wrap(e.r)}`;
        }
        if (e.op === '+' || e.op === '-') {
          if (e.l.k === 'null' || e.r.k === 'null') return 'BLANK()';
          const lc0 = isConstNonNull(e.l), rc0 = isConstNonNull(e.r);
          if (!lc0 && !rc0) {
            const id = ++varSeq;
            return `(VAR __wl${id} = ${dax(e.l)} VAR __wr${id} = ${dax(e.r)} RETURN IF(ISBLANK(__wl${id}) || ISBLANK(__wr${id}), BLANK(), __wl${id} ${e.op} __wr${id}))`;
          }
          if (!lc0 || !rc0) {
            const id = ++varSeq;
            const v = `__wv${id}`;
            return !lc0
              ? `(VAR ${v} = ${dax(e.l)} RETURN IF(ISBLANK(${v}), BLANK(), ${v} ${e.op} ${wrap(e.r)}))`
              : `(VAR ${v} = ${dax(e.r)} RETURN IF(ISBLANK(${v}), BLANK(), ${wrap(e.l)} ${e.op} ${v}))`;
          }
        }
        const ops = { '*': '*', '+': '+', '-': '-', '=': '=', '<>': '<>', '<': '<', '<=': '<=', '>': '>', '>=': '>=', AND: '&&', OR: '||' };
        if (!ops[e.op]) throw new Error(`the operator ${e.op}`);
        const l = wrap(e.l), r = wrap(e.r), body = `${l} ${ops[e.op]} ${r}`;
        // A missing related row is NULL: even <> must not select it.
        return filterTable && ['=', '<>', '<', '<=', '>', '>='].includes(e.op) ? nullGuard([e.l, e.r], [l, r], body) : body;
      }
      case 'not': {
        const pred = ['isnull', 'isdistinct', 'in', 'between', 'like', 'not'].includes(e.e.k)
          || (e.e.k === 'bin' && ['=', '<>', '<', '<=', '>', '>=', 'AND', 'OR'].includes(e.e.op));
        const de = dax(e.e);
        return pred && !filterTable ? `NOT (${de})` : nullGuard([e.e], [de], `NOT (${de})`);
      }
      case 'isdistinct': {
        const eq = `(${wrap(e.l)} == ${wrap(e.r)})`;
        return e.not ? eq : `NOT ${eq}`;
      }
      case 'between': {
        const dx = dax(e.e), dlo = dax(e.lo), dhi = dax(e.hi);
        const body = `(${dx} >= ${dlo} && ${dx} <= ${dhi})`;
        return nullGuard([e.e, e.lo, e.hi], [dx, dlo, dhi], e.not ? `NOT ${body}` : body);
      }
      case 'in': {
        const dx = dax(e.e);
        const body = `(${dx} IN {${e.list.map(dax).join(', ')}})`;
        return nullGuard([e.e], [dx], e.not ? `NOT ${body}` : body);
      }
      case 'like': {
        const dx = dax(e.e), dp = dax(e.pat);
        if (e.pat.k === 'str') {
          const p = e.pat.v, inner = p.replace(/^%/, '').replace(/%$/, '');
          if (!/[%_]/.test(inner)) {
            const starts = p.startsWith('%'), ends = p.length > 1 && p.endsWith('%'), n = [...inner].length;
            let pred;
            if (e.ilike) {
              pred = starts && ends ? `CONTAINSSTRING(${dx}, ${daxStr(inner.replace(/[?*~]/g, '~$&'))})`
                : ends ? `(LEFT(${dx}, ${n}) = ${daxStr(inner)})`
                : starts ? `(RIGHT(${dx}, ${n}) = ${daxStr(inner)})`
                : `(${dx} = ${daxStr(inner)})`;
            } else {
              pred = starts && ends ? `CONTAINSSTRINGEXACT(${dx}, ${daxStr(inner)})`
                : ends ? `EXACT(LEFT(${dx}, ${n}), ${daxStr(inner)})`
                : starts ? `EXACT(RIGHT(${dx}, ${n}), ${daxStr(inner)})`
                : `EXACT(${dx}, ${daxStr(inner)})`;
            }
            return nullGuard([e.e], [dx], e.not ? `NOT (${pred})` : pred);
          }
        }
        const pred = e.ilike ? `SQL.LIKE(LOWER(${dx}), LOWER(${dp}))` : `SQL.LIKE(${dx}, ${dp})`;
        return nullGuard([e.e, e.pat], [dx, dp], e.not ? `NOT (${pred})` : pred);
      }
      case 'case': {
        if (e.base) {
          const b = dax(e.base), els = e.else ? dax(e.else) : 'BLANK()';
          const sw = `SWITCH(${b}, ${e.whens.map(x => `${dax(x.when)}, ${dax(x.then)}`).join(', ')}, ${els})`;
          return isConstNonNull(e.base) ? sw : `IF(ISBLANK(${b}), ${els}, ${sw})`;
        }
        // CASE WHEN b IS NULL OR b = 0 THEN alt ELSE a / b END: DIVIDE(a, b, alt).
        const w = e.whens[0]?.when;
        const div = e.else?.k === 'bin' && e.else.op === '/' ? e.else : null;
        if (e.whens.length === 1 && div && w?.k === 'bin' && w.op === 'OR') {
          const parts = [w.l, w.r];
          const b = div.r;
          if (parts.some(p => p.k === 'isnull' && !p.not && same(p.e, b)) && parts.some(p => p.k === 'bin' && p.op === '=' && same(p.l, b) && isZero(p.r))) {
            return `DIVIDE(${dax(unCast(div.l))}, ${dax(b)}, ${dax(e.whens[0].then)})`;
          }
        }
        // A SQL WHEN comparison with a NULL operand is UNKNOWN, so skip that branch.
        const condition = p => {
          if (p.k !== 'bin' || !['=', '<>', '<', '<=', '>', '>='].includes(p.op)) return dax(p);
          const l = wrap(p.l), r = wrap(p.r);
          return nullGuard([p.l, p.r], [l, r], `${l} ${p.op} ${r}`);
        };
        return `SWITCH(TRUE(), ${e.whens.map(x => `${condition(x.when)}, ${dax(x.then)}`).join(', ')}${e.else ? `, ${dax(e.else)}` : ''})`;
      }
      case 'null': return 'BLANK()';
      case 'bool': return e.v ? 'TRUE()' : 'FALSE()';
      case 'isnull': return `${e.not ? 'NOT ' : ''}ISBLANK(${dax(e.e)})`;
      default: throw new Error(e.k);
    }
  }
  const wrap = e => (e.k === 'bin' ? `(${dax(e)})` : dax(e));
  return {
    run(dataset) {
      home = () => dataset ?? firstTable(root) ?? (() => { throw new Error('COUNT(*) of a model-scoped metric names no dataset'); })();
      return { dax: dax(root), tables, requiredCols };
    },
  };
}

const WINDOW_METRIC_AGG = new Set(['SUM', 'AVG', 'MIN', 'MAX', 'COUNT', 'AGG', 'MEDIAN',
  'STDDEV', 'STDDEV_SAMP', 'STDDEV_POP', 'VARIANCE', 'VAR_SAMP', 'VAR_POP',
  'PERCENTILE_CONT', 'PERCENTILE_DISC', 'APPROX_COUNT_DISTINCT', 'APPROX_PERCENTILE']);
const OSSIE_TO_MODEL_TYPE = {
  String: 'string', Integer: 'int', Decimal: 'decimal', Float: 'double',
  Boolean: 'bool', Date: 'datetime', Time: 'datetime', DateTime: 'datetime', DateTimeTz: 'datetime',
};
const hasOver = n => {
  if (!n || typeof n !== 'object') return false;
  if (n.k === 'call' && n.over) return true;
  for (const v of Object.values(n)) {
    if (Array.isArray(v) ? v.some(hasOver) : hasOver(v)) return true;
  }
  return false;
};
const isDecimalAgg = (n, resolve) => {
  if (!n || n.k !== 'call') return false;
  if (!['SUM', 'MIN', 'MAX'].includes(n.fn) || n.args.length !== 1 || n.distinct || n.filter) return false;
  const a = n.args[0];
  return a?.k === 'id' && resolve(a.parts)?.type === 'Decimal';
};

// A metric's SQL as DAX. `dataset`: the dataset it is declared on ({ name, fields }), or null
// for a model-scoped one; `datasets`: every dataset. Its home table is the dataset's, or else
// the first one it reads. In a dataset's metric, source.column is the field that is that column
// of the source (unless the dataset has a field named source); in the model's, AGG(dataset.metric)
// is that measure. `sourceOf(dataset, column)`: the column of the table that is a source column
// no field declares (ossie.js adds it). Post-aggregation windowed metrics (`OVER (...)`) return a `window` spec that
// SqlTranslator lowers at SQL query time over the grouped base relation (`__base`).
// Throws when the SQL is beyond this subset.
export function metricDax(sql, dataset, datasets, { name = null, datatype = null, sourceOf = () => null } = {}) {
  const fieldIn = (d, name) => (d.fields ?? []).find(f => lc(f.name) === lc(name));
  const byName = new Map(datasets.map(d => [lc(d.name), d]));
  const sourceField = (d, column) => (d.fields ?? []).find(f => lc((f.expression?.sql != null ? sourceColumnOf(f.expression.sql)
    : dialectSourceOf(f.expression?.dialects?.find(x => x.dialect !== 'DAX')?.expression)) ?? '') === lc(column));
  const resolve = (parts, type) => {
    if (parts.length === 1 && dataset) {
      const f = fieldIn(dataset, parts[0]);
      return f ? { table: dataset.name, column: f.name, type: f.datatype } : null;
    }
    if (parts.length === 2 && dataset && lc(parts[0]) === 'source' && !fieldIn(dataset, 'source')) {
      const f = sourceField(dataset, parts[1]) ?? sourceOf(dataset.name, parts[1], type);
      return f ? { table: dataset.name, column: f.name, type: f.datatype } : null;
    }
    // A model-scoped metric's bare name: the field of that name, when one dataset has it.
    if (parts.length === 1) {
      const has = datasets.filter(d => fieldIn(d, parts[0]));
      const f = has.length === 1 ? fieldIn(has[0], parts[0]) : null;
      return f ? { table: has[0].name, column: f.name, type: f.datatype } : null;
    }
    if (parts.length === 2) {
      const d = byName.get(lc(parts[0]));
      const f = d && fieldIn(d, parts[1]);
      return f ? { table: d.name, column: f.name, type: f.datatype } : null;
    }
    return null;
  };
  const metric = parts => {
    const d = !dataset && parts.length === 2 ? byName.get(lc(parts[0])) : null;
    const m = (d?.metrics ?? []).find(x => lc(x.name) === lc(parts[1]));
    return m ? { dataset: d.name, name: m.name } : null;
  };
  const keysOf = t => {
    const d = byName.get(lc(t));
    if (!d) return [];
    if (d.primary_key?.length) return d.primary_key;
    return (d.fields ?? []).filter(f => sourceColumnOf(f.expression?.sql) != null || dialectSourceOf(f.expression?.dialects?.[0]?.expression) != null).map(f => f.name);
  };
  const ast = parseSql(sql);
  if (hasOver(ast)) {
    const aggs = [], aggByDax = new Map(), tables = new Set();
    const extractAggs = n => {
      if (!n || typeof n !== 'object') return n;
      if (n.k === 'call' && !n.over && WINDOW_METRIC_AGG.has(n.fn)) {
        if (hasOver(n)) throw new Error('window function inside an aggregate');
        const sub = toDax(n, resolve, metric, keysOf).run(dataset?.name);
        for (const t of sub.tables) tables.add(t);
        let id = aggByDax.get(sub.dax);
        if (!id) {
          id = `__a${aggs.length + 1}`;
          aggByDax.set(sub.dax, id);
          aggs.push({ id, dax: sub.dax });
        }
        return { k: 'slot', id, dec: isDecimalAgg(n, resolve) };
      }
      if (n.k === 'call') {
        return {
          ...n,
          args: n.args.map(extractAggs),
          ...(n.filter ? { filter: extractAggs(n.filter) } : {}),
          ...(n.withinGroup ? { withinGroup: n.withinGroup.map(o => ({ ...o, e: extractAggs(o.e) })) } : {}),
          ...(n.over ? {
            over: {
              ...n.over,
              part: n.over.part.map(extractAggs),
              order: n.over.order.map(o => ({ ...o, e: extractAggs(o.e) })),
            },
          } : {}),
        };
      }
      if (n.k === 'bin' || n.k === 'isdistinct') return { ...n, l: extractAggs(n.l), r: extractAggs(n.r) };
      if (n.k === 'not' || n.k === 'neg' || n.k === 'isnull' || n.k === 'cast') return { ...n, e: extractAggs(n.e) };
      if (n.k === 'in') return { ...n, e: extractAggs(n.e), list: n.list.map(extractAggs) };
      if (n.k === 'between') return { ...n, e: extractAggs(n.e), lo: extractAggs(n.lo), hi: extractAggs(n.hi) };
      if (n.k === 'like') return { ...n, e: extractAggs(n.e), pat: extractAggs(n.pat) };
      if (n.k === 'case') return { ...n, base: n.base ? extractAggs(n.base) : null, whens: n.whens.map(w => ({ when: extractAggs(w.when), then: extractAggs(w.then) })), else: n.else ? extractAggs(n.else) : null };
      return n;
    };
    const outerAst = extractAggs(ast);
    const outer = toDax(outerAst, resolve, metric, keysOf, { winRel: '__base' }).run(dataset?.name);
    for (const t of outer.tables) tables.add(t);
    const type = (datatype && OSSIE_TO_MODEL_TYPE[datatype])
      ?? (ast.k === 'call' && ast.over && ['RANK', 'DENSE_RANK', 'ROW_NUMBER', 'NTILE', 'COUNT'].includes(ast.fn) ? 'int' : 'double');
    const label = name ? ` '${name}'` : '';
    return {
      dax: `ERROR(${daxStr(`windowed metric${label} requires a SQL GROUP BY query`)})`,
      table: dataset?.name ?? [...tables][0] ?? null,
      window: { aggs, expr: outer.dax, requiredCols: outer.requiredCols, type },
    };
  }
  const { dax, tables } = toDax(ast, resolve, metric, keysOf).run(dataset?.name);
  return { dax, table: dataset?.name ?? [...tables][0] ?? null };
}

// A date part written bare (DATE_TRUNC(month, d)) as its text: a name in a field is a source column.
const DATE_PART_FIRST = new Set(['DATE_TRUNC', 'DATEDIFF', 'DATEADD']);
function unitsAsText(n) {
  if (!n || typeof n !== 'object') return n;
  if (Array.isArray(n)) return n.map(unitsAsText);
  const out = Object.fromEntries(Object.entries(n).map(([k, v]) => [k, unitsAsText(v)]));
  const u = out.k === 'call' && DATE_PART_FIRST.has(out.fn) ? out.args[0] : null;
  if (u?.k === 'id' && u.parts.length === 1) out.args = [{ k: 'str', v: u.parts[0] }, ...out.args.slice(1)];
  return out;
}

// A field's SQL as the DAX of a calculated column of `dataset`: its identifiers are source
// columns, each the source of one of `columns` ({ name, source }), the table's data columns, or
// else the column `sourceOf(table, column)` gives (a field declares no other: they are not fields).
export function fieldDax(sql, table, columns, primaryKey = [], sourceOf = () => null) {
  const resolve = (parts, type) => {
    if (parts.length !== 1) return null;
    const c = columns.find(x => lc(x.source) === lc(parts[0])) ?? sourceOf(table, parts[0], type);
    return c ? { table, column: c.name } : null;
  };
  const keys = primaryKey?.length ? primaryKey.filter(k => columns.some(c => lc(c.name) === lc(k))) : [];
  const baseCols = keys.length ? keys : columns.map(c => c.name);
  return toDax(unitsAsText(parseSql(sql)), resolve, () => null, t => (lc(t) === lc(table) ? baseCols : [])).run(table).dax;
}

// A legacy unquoted column name with spaces (e.g., "Order Date", "Unit #1") contains no SQL
// expression punctuation or statement/clause keywords; anything else that fails to parse is an
// unsupported SQL expression, never a physical source column.
const LEGACY_COL = /^[\p{L}_][\p{L}\p{N}_ #$]*$/u;
const SQL_EXPR_KW = /^(?:SELECT|WITH|CASE|CAST|TRY_CAST|EXISTS|INTERVAL|WHEN|THEN|ELSE|END|WHERE|HAVING|UNION|EXCEPT|INTERSECT)\b|\b(?:WHEN\s+\S+\s+THEN|BETWEEN\s+\S+\s+AND|IS\s+(?:NOT\s+)?(?:NULL|DISTINCT|TRUE|FALSE)|SELECT\s+\S+\s+FROM)\b/i;

// A field's SQL in a dialect, where a file of an earlier draft wrote its source column as it was,
// unquoted: the column when it is one, or when it is a plain unquoted name with spaces;
// null when it is an expression (parsed or unparseable), a calculated column.
export function dialectSourceOf(sql) {
  if (sql == null) return null;
  const s = String(sql).trim();
  if (!s) return null;
  try {
    const e = parseSql(s);
    return e.k === 'id' && e.parts.length === 1 ? e.parts[0] : null;
  } catch {
    return LEGACY_COL.test(s) && !SQL_EXPR_KW.test(s) ? s : null;
  }
}

// Whether a field's SQL is a column of its source, and which: a bare or quoted identifier.
export function sourceColumnOf(sql) {
  if (sql == null) return null;
  try {
    const e = parseSql(String(sql));
    return e.k === 'id' && e.parts.length === 1 ? e.parts[0] : null;
  } catch {
    return null;
  }
}
