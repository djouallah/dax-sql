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
  const re = /\s+|("(?:[^"]|"")*")|('(?:[^']|'')*')|(\d+(?:\.\d*)?(?:[eE][-+]?\d+)?|\.\d+(?:[eE][-+]?\d+)?)|([A-Za-z_][A-Za-z0-9_$]*)|(<>|!=|<=|>=|\|\||[-+*/%(),.=<>])/y;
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

// The SQL a metric or a field is written in, as a tree: num, str, id { parts }, call { fn,
// args, distinct, star }, cast { e, type }, case { whens: [{ when, then }], else }, bin { op,
// l, r }, isnull { e, not }, neg { e }.
function parseSql(src) {
  const toks = lexSql(src);
  let i = 0;
  const peek = () => toks[i];
  const kw = w => peek()?.t === 'id' && peek().up === w;
  const op = v => peek()?.t === 'op' && peek().v === v;
  const eat = v => ((op(v) || kw(v)) ? (i++, true) : false);
  const need = v => { if (!eat(v)) throw new Error(`expected ${v}`); };
  const LEVELS = [['OR'], ['AND'], ['=', '<>', '!=', '<', '<=', '>', '>='], ['+', '-', '||'], ['*', '/', '%']];
  function level(n) {
    if (n === LEVELS.length) return unary();
    let l = level(n + 1);
    for (;;) {
      if (n === 2 && kw('IS')) {
        i++;
        const not = eat('NOT');
        need('NULL');
        l = { k: 'isnull', e: l, not };
        continue;
      }
      const o = LEVELS[n].find(x => op(x) || kw(x));
      if (!o) return l;
      i++;
      l = { k: 'bin', op: o === '!=' ? '<>' : o, l, r: level(n + 1) };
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
    if (t.t === 'op' && t.v === '(') { const e = level(0); need(')'); return e; }
    if (t.t !== 'id') throw new Error(`unexpected ${t.v}`);
    if (!t.q && t.up === 'NULL') return { k: 'null' };
    if (!t.q && (t.up === 'TRUE' || t.up === 'FALSE')) return { k: 'bool', v: t.up === 'TRUE' };
    if (!t.q && (t.up === 'DATE' || t.up === 'TIMESTAMP' || t.up === 'TIMESTAMP_NTZ') && peek()?.t === 'str') {
      return { k: 'date', v: toks[i++].v };
    }
    if (!t.q && t.up === 'CASE') {
      const whens = [];
      while (eat('WHEN')) { const when = level(0); need('THEN'); whens.push({ when, then: level(0) }); }
      const otherwise = eat('ELSE') ? level(0) : null;
      need('END');
      return { k: 'case', whens, else: otherwise };
    }
    if (!t.q && t.up === 'EXTRACT' && op('(')) {
      i++;
      const part = toks[i++]?.up;
      if (!part) throw new Error('EXTRACT expects a date part');
      need('FROM');
      const e = level(0);
      need(')');
      return { k: 'call', fn: 'EXTRACT', args: [{ k: 'str', v: part }, e], distinct: false };
    }
    if (!t.q && t.up === 'CAST' && op('(')) {
      i++;
      const e = level(0);
      need('AS');
      const type = toks[i++]?.v?.toUpperCase();
      need(')');
      return { k: 'cast', e, type };
    }
    if (!t.q && op('(')) {
      i++;
      if (eat('*')) { need(')'); return { k: 'call', fn: t.up, args: [], star: true }; }
      const distinct = eat('DISTINCT');
      const args = [];
      if (!op(')')) do args.push(level(0)); while (eat(','));
      need(')');
      // agg(x) FILTER (WHERE cond): the aggregate over the rows where cond is true.
      let filter = null, over = null;
      if (kw('FILTER') && toks[i + 1]?.t === 'op' && toks[i + 1].v === '(') {
        i += 2;
        need('WHERE');
        filter = level(0);
        need(')');
      }
      // fn(...) OVER ([PARTITION BY ...] [ORDER BY ...] [ROWS|RANGE ...]): portable window expression.
      if (kw('OVER') && toks[i + 1]?.t === 'op' && toks[i + 1].v === '(') {
        i += 2;
        const part = [], order = [];
        let frame = null;
        if (eat('PARTITION')) {
          need('BY');
          do part.push(level(0)); while (eat(','));
        }
        if (eat('ORDER')) {
          need('BY');
          do {
            const e = level(0);
            const desc = eat('DESC') ? true : (eat('ASC'), false);
            let nulls = null;
            if (eat('NULLS')) nulls = eat('FIRST') ? 'FIRST' : (need('LAST'), 'LAST');
            order.push({ e, desc, nulls });
          } while (eat(','));
        }
        if (kw('ROWS') || kw('RANGE') || kw('GROUPS')) {
          const start = i;
          let depth = 0;
          while (i < toks.length && !(depth === 0 && op(')'))) {
            if (op('(')) depth++;
            else if (op(')')) depth--;
            i++;
          }
          frame = toks.slice(start, i).map(x => x.up ?? x.v).join(' ');
        }
        need(')');
        over = { part, order, frame };
      }
      return { k: 'call', fn: t.up, args, distinct, ...(filter ? { filter } : {}), ...(over ? { over } : {}) };
    }
    const parts = [t.v];
    while (op('.') && toks[i + 1]?.t === 'id') { i++; parts.push(toks[i++].v); }
    return { k: 'id', parts };
  }
  const e = level(0);
  if (i < toks.length) throw new Error(`unexpected ${toks[i].v}`);
  return e;
}

const daxTable = n => `'${String(n).replace(/'/g, "''")}'`;
const daxCol = (t, c) => `${daxTable(t)}[${String(c).replace(/]/g, ']]')}]`;
const daxStr = s => `"${String(s).replace(/"/g, '""')}"`;
const isZero = e => e?.k === 'num' && Number(e.v) === 0;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const unCast = e => (e?.k === 'cast' && (e.type === 'DOUBLE' || e.type === 'FLOAT') ? e.e : e);

// `resolve(parts)`: the { table, column } an identifier names, or null. `metric(parts)`: the
// { dataset, name } of the dataset's metric AGG evaluates, or null.
function toDax(root, resolve, metric = () => null) {
  const tables = new Set();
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
  // An aggregate's argument without its CAST to a double, which says nothing in DAX (a double
  // already, or an integer that AVERAGE makes one); but a fixed decimal's stays a CONVERT, as
  // DAX's aggregates of one are fixed decimals: AVG(CAST(sal AS DOUBLE)) is not AVERAGE(sal).
  const aggArg = a => (a?.k === 'cast' && (a.type === 'DOUBLE' || a.type === 'FLOAT') && a.e?.k === 'id' && col(a.e)?.type === 'Decimal' ? a : unCast(a));
  // Whether an expression is a fixed decimal in DAX: a Decimal field, its SUM, MIN or MAX, a
  // CAST to DECIMAL, and + or - of those and whole numbers.
  const isDec = e => {
    if (!e) return false;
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
    return fn === 'AVG' && x.k === 'id' && col(x)?.type === 'Decimal' ? { k: 'cast', e: x, type: 'DOUBLE' } : x;
  };
  function count(e) {
    if (e?.k !== 'call' || e.fn !== 'COUNT') return null;
    if (e.star) {
      const t = home();
      return `COUNTROWS(${daxTable(t)})`;
    }
    const c = col(unCast(e.args[0]));
    if (!c) throw new Error('COUNT reads one field');
    return e.distinct ? `DISTINCTCOUNTNOBLANK(${daxCol(c.table, c.column)})` : `COUNTA(${daxCol(c.table, c.column)})`;
  }
  // COUNT(*) has no column to say its table: the dataset's, or the one other columns are in.
  let home = () => { throw new Error('COUNT(*) of a model-scoped metric names no dataset'); };
  function dax(e) {
    switch (e.k) {
      case 'num': return e.v;
      case 'str': return daxStr(e.v);
      case 'neg': return `-${wrap(e.e)}`;
      case 'id': {
        const c = col(e);
        if (!c) throw new Error(`no field ${e.parts.join('.')}`);
        return daxCol(c.table, c.column);
      }
      case 'date': {
        const m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(e.v.trim());
        if (!m) throw new Error(`date literal ${e.v}`);
        const d = `DATE(${+m[1]}, ${+m[2]}, ${+m[3]})`;
        return m[4] != null ? `(${d} + TIME(${+m[4]}, ${+m[5]}, ${+(m[6] ?? 0)}))` : d;
      }
      case 'cast': {
        if (e.type === 'DATE') {
          const x = dax(e.e);
          return `IF(ISBLANK(${x}), BLANK(), DATE(YEAR(${x}), MONTH(${x}), DAY(${x})))`;
        }
        const to = { DOUBLE: 'DOUBLE', FLOAT: 'DOUBLE', INTEGER: 'INTEGER', INT: 'INTEGER', BIGINT: 'INTEGER', DECIMAL: 'CURRENCY', NUMERIC: 'CURRENCY', TIMESTAMP: 'DATETIME', TIMESTAMP_NTZ: 'DATETIME' }[e.type];
        if (!to) throw new Error(`CAST to ${e.type}`);
        return `CONVERT(${dax(e.e)}, ${to})`;
      }
      case 'call': {
        // Window expression: fn(...) OVER ([PARTITION BY ...] [ORDER BY ...] [ROWS|RANGE ...]).
        if (e.over) {
          const { part, order, frame } = e.over;
          const t = (e.args.length ? firstTable(e.args[0]) : null) ?? order.map(o => firstTable(o.e)).find(Boolean) ?? part.map(firstTable).find(Boolean) ?? home();
          const cols = [], seen = new Set();
          const collectCols = node => {
            if (!node || typeof node !== 'object') return;
            if (node.k === 'id') {
              const c = col(node);
              if (c && c.table === t) {
                const ref = daxCol(c.table, c.column);
                if (!seen.has(ref)) { seen.add(ref); cols.push(ref); }
              }
              return;
            }
            for (const v of Object.values(node)) {
              if (Array.isArray(v)) v.forEach(collectCols);
              else if (v && typeof v === 'object') collectCols(v);
            }
          };
          part.forEach(collectCols);
          order.forEach(o => collectCols(o.e));
          if (e.fn === 'LAG' || e.fn === 'LEAD') e.args.slice(0, 1).forEach(collectCols);
          const rel = cols.length ? `ALL(${cols.join(', ')})` : `ALL(${daxTable(t)})`;
          const ob = order.length ? `ORDERBY(${order.map(o => `${dax(o.e)}, ${o.desc ? 'DESC' : 'ASC'}`).join(', ')})` : null;
          const pb = part.length ? `PARTITIONBY(${part.map(dax).join(', ')})` : null;
          const clauses = [rel, ...(ob ? [ob] : []), ...(pb ? [pb] : [])].join(', ');
          if (e.fn === 'LAG' || e.fn === 'LEAD') {
            if (e.args.length < 1 || !ob) throw new Error(`${e.fn}() OVER requires an expression and ORDER BY`);
            const step = e.args[1] ? Number(dax(e.args[1])) : 1;
            const delta = e.fn === 'LAG' ? -step : step;
            return `CALCULATE(SELECTEDVALUE(${dax(e.args[0])}), OFFSET(${delta}, ${clauses}))`;
          }
          if (e.fn === 'RANK' || e.fn === 'DENSE_RANK' || e.fn === 'ROW_NUMBER') {
            if (!ob) throw new Error(`${e.fn}() OVER requires ORDER BY`);
            const ties = e.fn === 'DENSE_RANK' ? 'DENSE' : 'SKIP';
            return e.fn === 'ROW_NUMBER' ? `ROWNUMBER(${clauses})` : `RANK(${ties}, ${clauses})`;
          }
          const names = AGG[e.fn] ?? (e.fn === 'COUNT' && !e.distinct ? ['COUNT', e.star ? 'COUNTROWS' : 'COUNTAX'] : null);
          if (names && !e.distinct) {
            const aggExpr = e.fn === 'COUNT' ? count(e) : (e.args[0]?.k === 'id' && col(e.args[0])
              ? `${names[0]}(${daxCol(col(e.args[0]).table, col(e.args[0]).column)})`
              : `${names[1]}(${daxTable(t)}, ${dax(avgArg(e.fn, e.args[0]))})`);
            if (!ob) {
              return part.length ? `CALCULATE(${aggExpr}, ALLEXCEPT(${daxTable(t)}, ${part.map(dax).join(', ')}))` : `CALCULATE(${aggExpr}, ${rel})`;
            }
            let fromPos = '1, ABS', toPos = '0, REL';
            if (frame) {
              const m = /^(?:ROWS|RANGE)\s+BETWEEN\s+(.+?)\s+AND\s+(.+)$/.exec(frame);
              const bound = (b, side) => {
                if (b === 'UNBOUNDED PRECEDING') return '1, ABS';
                if (b === 'UNBOUNDED FOLLOWING') return '-1, ABS';
                if (b === 'CURRENT ROW') return '0, REL';
                const n = /^(\d+)\s+(PRECEDING|FOLLOWING)$/.exec(b);
                if (n) return `${n[2] === 'PRECEDING' ? -Number(n[1]) : Number(n[1])}, REL`;
                throw new Error(`window frame ${frame}`);
              };
              if (m) { fromPos = bound(m[1], 'from'); toPos = bound(m[2], 'to'); }
              else if (/^(?:ROWS|RANGE)\s+UNBOUNDED PRECEDING$/.test(frame)) { fromPos = '1, ABS'; toPos = '0, REL'; }
              else throw new Error(`window frame ${frame}`);
            }
            return `CALCULATE(${aggExpr}, WINDOW(${fromPos}, ${toPos}, ${clauses}))`;
          }
          throw new Error(`${e.fn}() OVER (...)`);
        }
        // agg(x) FILTER (WHERE cond): its X form over the rows of its table that cond keeps.
        if (e.filter) {
          const names = AGG[e.fn] ?? (e.fn === 'COUNT' && !e.distinct ? ['COUNT', e.star ? 'COUNTROWS' : 'COUNTAX'] : null);
          if (!names || e.distinct) throw new Error(`${e.fn}(${e.distinct ? 'DISTINCT ' : ''}...) FILTER (WHERE ...)`);
          const t = e.star ? home() : firstTable(aggArg(e.args[0]));
          if (!t) throw new Error(`${e.fn} reads no field`);
          const rows = `FILTER(${daxTable(t)}, ${dax(e.filter)})`;
          return e.star ? `COUNTROWS(${rows})` : `${names[1]}(${rows}, ${dax(avgArg(e.fn, e.args[0]))})`;
        }
        // Dates, blank where SQL's are NULL (DAX's YEAR of a blank is 1899).
        const orBlank = (args, x) => `IF(${args.map(a => `ISBLANK(${a})`).join(' || ')}, BLANK(), ${x})`;
        const datePart = (part, arg) => {
          const d = dax(arg);
          // OSSIE_SQL_2026 DAYOFWEEK is ISO 8601 (Monday=1 .. Sunday=7, apache/ossie#848).
          if (part === 'DAYOFWEEK') return orBlank([d], `WEEKDAY(${d}, 2)`);
          if (part === 'DAYOFYEAR') return orBlank([d], `DATEDIFF(DATE(YEAR(${d}), 1, 1), ${d}, DAY) + 1`);
          if (['YEAR', 'QUARTER', 'MONTH', 'DAY', 'HOUR', 'MINUTE', 'SECOND'].includes(part)) return orBlank([d], `${part}(${d})`);
          throw new Error(`date part ${part}`);
        };
        if (['YEAR', 'QUARTER', 'MONTH', 'DAY', 'HOUR', 'MINUTE', 'SECOND', 'DAYOFWEEK', 'DAYOFYEAR'].includes(e.fn) && e.args.length === 1 && !e.distinct) {
          return datePart(e.fn, e.args[0]);
        }
        if ((e.fn === 'EXTRACT' || e.fn === 'DATE_PART') && e.args.length === 2 && !e.distinct && e.args[0].k === 'str') {
          return datePart(e.args[0].v.toUpperCase(), e.args[1]);
        }
        if (e.fn === 'DATE_TRUNC' && e.args.length === 2 && e.args[0].k === 'str') {
          const d = dax(e.args[1]), unit = e.args[0].v.toLowerCase();
          const start = {
            year: `DATE(YEAR(${d}), 1, 1)`,
            quarter: `DATE(YEAR(${d}), (QUARTER(${d}) - 1) * 3 + 1, 1)`,
            month: `DATE(YEAR(${d}), MONTH(${d}), 1)`,
            week: `(DATE(YEAR(${d}), MONTH(${d}), DAY(${d})) - (WEEKDAY(${d}, 2) - 1))`,
            day: `DATE(YEAR(${d}), MONTH(${d}), DAY(${d}))`,
          }[unit];
          if (!start) throw new Error(`DATE_TRUNC('${e.args[0].v}', ...)`);
          return orBlank([d], start);
        }
        if (e.fn === 'DATEDIFF' && e.args.length === 3 && e.args[0].k === 'id' && e.args[0].parts.length === 1) {
          const unit = e.args[0].parts[0].toUpperCase();
          if (!['DAY', 'WEEK', 'MONTH', 'QUARTER', 'YEAR', 'HOUR', 'MINUTE', 'SECOND'].includes(unit)) throw new Error(`DATEDIFF(${unit}, ...)`);
          const a = dax(e.args[1]), b = dax(e.args[2]);
          // OSSIE_SQL_2026 DATEDIFF counts boundaries crossed; week boundaries are Monday-start
          // (DATE_TRUNC('week', ...), apache/ossie#816), whereas DAX WEEK starts Sunday.
          if (unit === 'WEEK') return orBlank([a, b], `DATEDIFF((${a}) - 1, (${b}) - 1, WEEK)`);
          return orBlank([a, b], `DATEDIFF(${a}, ${b}, ${unit})`);
        }
        // SQL:2023 feature T054 (apache/ossie#933): GREATEST/LEAST return NULL if any argument is NULL.
        if ((e.fn === 'GREATEST' || e.fn === 'LEAST') && e.args.length >= 2 && !e.distinct) {
          const fn = e.fn === 'GREATEST' ? 'MAX' : 'MIN';
          const xs = e.args.map(dax);
          return orBlank(xs, xs.reduce((a, b) => `${fn}(${a}, ${b})`));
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
            if (c) return `AVERAGEX(FILTER(${daxTable(c.table)}, ${dax(a.filter)}), ${daxCol(c.table, c.column)})`;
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
        const names = AGG[e.fn];
        if (names && e.args.length === 1 && !e.distinct) {
          const arg = avgArg(e.fn, e.args[0]);
          const c = arg.k === 'id' ? col(arg) : null;
          if (c) return `${names[0]}(${daxCol(c.table, c.column)})`;
          const t = firstTable(arg);
          if (!t) throw new Error(`${e.fn} reads no field`);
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
        if (e.op === '*' && ((isDec(e.l) && isDbl(e.r)) || (isDbl(e.l) && isDec(e.r)))) {
          return `${asDouble(e.l) ?? wrap(e.l)} * ${asDouble(e.r) ?? wrap(e.r)}`;
        }
        const ops = { '*': '*', '+': '+', '-': '-', '||': '&', '=': '=', '<>': '<>', '<': '<', '<=': '<=', '>': '>', '>=': '>=', AND: '&&', OR: '||' };
        if (!ops[e.op]) throw new Error(`the operator ${e.op}`);
        return `${wrap(e.l)} ${ops[e.op]} ${wrap(e.r)}`;
      }
      case 'case': {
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
        return `SWITCH(TRUE(), ${e.whens.map(x => `${dax(x.when)}, ${dax(x.then)}`).join(', ')}${e.else ? `, ${dax(e.else)}` : ''})`;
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
      return { dax: dax(root), tables };
    },
  };
}

// A metric's SQL as DAX. `dataset`: the dataset it is declared on ({ name, fields }), or null
// for a model-scoped one; `datasets`: every dataset. Its home table is the dataset's, or else
// the first one it reads. In a dataset's metric, source.column is the field that is that column
// of the source (unless the dataset has a field named source); in the model's, AGG(dataset.metric)
// is that measure. Throws when the SQL is beyond this subset.
export function metricDax(sql, dataset, datasets) {
  const fieldIn = (d, name) => (d.fields ?? []).find(f => lc(f.name) === lc(name));
  const byName = new Map(datasets.map(d => [lc(d.name), d]));
  const sourceField = (d, column) => (d.fields ?? []).find(f => lc(sourceColumnOf(f.expression?.sql ?? '') ?? '') === lc(column));
  const resolve = parts => {
    if (parts.length === 1 && dataset) {
      const f = fieldIn(dataset, parts[0]);
      return f ? { table: dataset.name, column: f.name, type: f.datatype } : null;
    }
    if (parts.length === 2 && dataset && lc(parts[0]) === 'source' && !fieldIn(dataset, 'source')) {
      const f = sourceField(dataset, parts[1]);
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
  const { dax, tables } = toDax(parseSql(sql), resolve, metric).run(dataset?.name);
  return { dax, table: dataset?.name ?? [...tables][0] ?? null };
}

// A field's SQL as the DAX of a calculated column of `dataset`: its identifiers are source
// columns, each the source of one of `columns` ({ name, source }), the table's data columns.
export function fieldDax(sql, table, columns) {
  const resolve = parts => {
    if (parts.length !== 1) return null;
    const c = columns.find(x => lc(x.source) === lc(parts[0]));
    return c ? { table, column: c.name } : null;
  };
  return toDax(parseSql(sql), resolve).run(table).dax;
}

// A field's SQL in a dialect, where a file of an earlier draft wrote its source column as it was,
// unquoted: the column when it is one, or when it is no SQL at all (a name with a space, say);
// null when it is an expression, a calculated column.
export function dialectSourceOf(sql) {
  try {
    const e = parseSql(String(sql));
    return e.k === 'id' && e.parts.length === 1 ? e.parts[0] : null;
  } catch {
    return String(sql);
  }
}

// Whether a field's SQL is a column of its source, and which: a bare or quoted identifier.
export function sourceColumnOf(sql) {
  try {
    const e = parseSql(String(sql));
    return e.k === 'id' && e.parts.length === 1 ? e.parts[0] : null;
  } catch {
    return null;
  }
}
