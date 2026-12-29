// DuckDB (1.1 and later; tested on 1.5).
import { Dialect } from './base.js';
import { mathSQL } from './duckdb-math.js';
import { serializeSQL } from './duckdb-serialize.js';
import { financialSQL } from './duckdb-financial.js';
import { statisticalSQL } from './duckdb-statistical.js';
import { scalarBounds } from './duckdb-bounds.js';

// ASCII's symbols (not the space, hyphen, apostrophe or underscore, which word sorting places),
// by code point, and as ICU orders them (en_US).
const SYMBOLS = '!"#$%&()*+,./:;<=>?@[\\]^`{|}~';
const ICU_SYMBOLS = ',;:!?."()[]{}@*/\\&#%`^+<=>|~$';
import { formatNumber, formatDate, generalNumber, generalDate, dateSerial, serialDate } from './duckdb-format.js';

const UNIT_SQL = { day: 'DAY', week: 'WEEK', month: 'MONTH', quarter: 'QUARTER', year: 'YEAR', hour: 'HOUR', minute: 'MINUTE', second: 'SECOND' };

// A value to 15 significant digits.
const g15 = v => `CAST(printf('%.15g', CAST(${v} AS DOUBLE)) AS DOUBLE)`;
// Currency wraps in signed 64-bit ten-thousandths. DuckDB's remainder keeps the
// dividend's sign: reduce first, then shift by a period and a half before reducing again.
const currency = v => `CAST((((CAST(${v} AS DECIMAL(38,4)) % 1844674407370955.1616 + 2767011611056432.7424) % 1844674407370955.1616) - 922337203685477.5808) AS DECIMAL(19,4))`;
// The forms of a date as text, after ISO's (strptime takes a month or a day of one digit).
const EN_US_DATES = ['%m/%d/%Y', '%m/%d/%Y %I:%M:%S %p', '%m/%d/%Y %I:%M %p', '%m/%d/%Y %H:%M:%S', '%m/%d/%Y %H:%M',
  '%B %d, %Y', '%b %d, %Y', '%B %d, %Y %I:%M:%S %p', '%B %d, %Y %I:%M %p', '%B %d, %Y %H:%M:%S', '%B %d, %Y %H:%M',
  '%B %d %Y', '%b %d %Y', '%d %B %Y', '%d %b %Y', '%B %Y', '%b %Y', '%d-%B-%Y', '%d-%b-%Y', '%Y/%m/%d', '%Y/%m/%d %H:%M:%S', '%Y/%m/%d %H:%M', '%Y-%m-%d'];
// Text as a date and time (`v`): M/D/YY in this century (DuckDB's cast reads 3/5/24 as the year
// 3), a time alone on 1899-12-30 (Power BI: DATEVALUE("12:30")), ISO, then as en-US writes one.
const enUsDate = (last, v = 'dax_d') => `CASE WHEN regexp_full_match(${v}, '[0-9]{1,2}/[0-9]{1,2}/[0-9]{2}') THEN try_strptime(${v}, '%m/%d/%y')
  WHEN regexp_full_match(${v}, '[0-9]{1,2}:[0-9]{2}(:[0-9]{2})?') THEN TIMESTAMP '1899-12-30'
  ELSE COALESCE(TRY_CAST(${v} AS TIMESTAMP), try_strptime(${v}, [${EN_US_DATES.map(f => `'${f}'`).join(', ')}])${last}) END`;
// Safe to repeat inline instead of allocating a per-row [body FOR x IN [v]][1] list wrapper:
// DuckDB 2.0 CSEs repeated flat expressions without list allocation overhead.
const safeInline = s => s.length <= 160 && !/\b(random|SELECT)\b/i.test(s);
// DuckDB overloads date/time functions across DATE/TIMESTAMP and INTERVAL, so untyped NULL
// (SQLNULL) fails binder resolution ("Could not choose a best candidate function").
const isTypedDate = n => (n?.k === 'lit' && n.v !== null && (n.t === 'date' || n.t === 'datetime'))
  || (n?.k === 'pop' && n.op === 'cast' && (n.to === 'date' || n.to === 'datetime'));
const tsArg = (v, n) => (isTypedDate(n) && n.t !== 'date' ? v : `CAST(${v} AS TIMESTAMP)`);
const dateArg = (v, n) => (isTypedDate(n) ? v : `CAST(${v} AS ${n?.t === 'date' ? 'DATE' : 'TIMESTAMP'})`);

export class DuckDBDialect extends Dialect {
  // DuckDB orders no window by a volatile expression, and error() is one (blind20261205-0019:
  // TOPN by a currency value, its overflow check): such a key is computed below the window.
  windowKeyBelow(sql) { return /\berror\(/.test(sql); }
  name = 'duckdb';
  // The plan's defined functions DuckDB has its own of (FORMAT's, UNICODE: unicode()).
  nativeFns = new Set(['format_number', 'format_date', 'dax_format_number', 'dax_format_date', 'unicode', 'exact', 'parse_datetime', 'checked_currency', 'currency_from_ticks']);
  prepareSql = scalarBounds;
  // Reserve MATERIALIZED for chained, >=3-use, or multi-read large-fact CTEs (>= 250k rows);
  // leave 2-read small leaf CTEs un-fenced so DuckDB 2.0 can push filters and projections across them.
  materialized = 'MATERIALIZED ';
  materializeCte(_d, { totalReads, cteReads, readsCte, scansLarge, expensiveLeaf }) {
    return cteReads >= 2 || (totalReads >= 2 && (readsCte || scansLarge || expensiveLeaf)) || totalReads >= 3;
  }

  type(t) { return t === 'double' ? 'DOUBLE' : super.type(t); }
  // A double to a whole number half away from zero, as DAX converts one (CONVERT(2.5, INTEGER)
  // is 3, of -0.5 -1): DuckDB's cast takes a half to the even number.
  cast(sql, t, from) {
    if (t === 'decimal' && from === 'int' && !/^-?\d{1,14}$/.test(sql)) return currency(sql);
    return t === 'int' && from === 'double' ? `CAST(round(${sql}) AS BIGINT)` : super.cast(sql, t);
  }
  neg(sql, t) { return t === 'decimal' ? currency(`(-${sql})`) : `(-${sql})`; }
  result(sql, op, t, aggregate) {
    // A direct SUM of fixed sums/differences needs just one wrap, after the grouping.
    if (t !== 'decimal' || op === 'div') return sql;
    return aggregate === 'sum' && op !== 'mul' ? sql : currency(sql);
  }
  // A number with a fraction as a DOUBLE (0.1e0): DuckDB reads 0.1 as a DECIMAL, its sums exact
  // (0.1 + 0.2 = 0.3, which DAX's doubles are not). A whole one too (-1e0): DuckDB reads -1 as an
  // INTEGER, and [Value] * 0 * -1.0 a whole 0, not DAX's -0 (adv-ty-negative-zero-aggregate-probe).
  literal(v, t) {
    if (typeof v === 'number' && t === 'double' && Number.isFinite(v) && !Object.is(v, -0)) { const s = this.num(v); return /e/i.test(s) ? s : `${s}e0`; }
    return super.literal(v, t);
  }
  // (A blank date as a DATE: beside a DATE column in a UNION it stays one, beside a TIMESTAMP it is
  // one. As a TIMESTAMP it made the column's dates timestamps: a subtotal's blank date.)
  nullOf(t) { return t === 'date' || t === 'datetime' ? 'CAST(NULL AS DATE)' : 'NULL'; }
  // A value of any kind is a VARIANT: it stays one among values of other kinds.
  variantType = true;
  // Text's MIN and MAX in its order: the value at the least or greatest sort key, the key of each
  // distinct text, not of each row (an ICU key is costly: SELECTEDVALUE of a status keyed 1.9 million
  // customer_demographics rows at TPC-DS SF1, a second; its 5 texts 7 ms). A blank is no text here.
  textMinMax(fn, x, key, e, keyOf) {
    if (!keyOf) return `arg_${fn}(${x}, ${key})`;
    return `list_${fn}([{'k': ${keyOf('dax_u')}, 'v': dax_u} FOR dax_u IN list(DISTINCT ${x}) IF dax_u IS NOT NULL]).v`;
  }
  // The first side of a text equality that is no column or constant, read as text.
  comparedText(sql) { return `CAST(${sql} AS VARCHAR)`; }
  standard(name, a, nodes, t, scalar) {
    const [x, y] = a;
    switch (name) {
      case 'dax_variant': return `CAST(${x} AS VARIANT)`;
      // A VARIANT's number or text, by the kind it holds. (A column of no known type is stored as
      // its own: a VARIANT for its kind to be read.)
      case 'variant_number': return nodes[0]?.t === 'variant' ? `CASE WHEN regexp_matches(variant_typeof(CAST(${x} AS VARIANT)), '^(U?INT|HUGEINT|UHUGEINT|FLOAT|DOUBLE|DECIMAL)') THEN CAST(${x} AS DOUBLE) END` : undefined;
      case 'variant_text': return nodes[0]?.t === 'variant' ? `CASE WHEN variant_typeof(CAST(${x} AS VARIANT)) = 'VARCHAR' THEN CAST(${x} AS VARCHAR) END` : undefined;
      // Whole-number division.
      case 'idiv': return `(${x} // ${y})`;
      case 'extract_dow': return `dayofweek(${dateArg(x, nodes[0])})`;
      case 'date_diff_microsecond': return `date_diff('microsecond', ${tsArg(x, nodes[0])}, ${tsArg(y, nodes[1])})`;
      case 'add_microseconds': return `(${tsArg(x, nodes[0])} + to_microseconds(${y}))`;
      // The last day of a month (EOMONTH, the end of a period: the month's start, q months on, a day
      // back) as last_day, which DuckDB pushes below a join as a condition on the column (the month
      // ends of SAMEPERIODLASTYEAR: 1.2 million rows tested after a join, 39 thousand so).
      case 'add_days': {
        const [m, k] = nodes, call = (v, n) => v?.k === 'pop' && v.op === 'call' && v.name === n;
        if (k?.k === 'lit' && k.v === -1 && call(m, 'add_months') && call(m.a[0], 'date_trunc_month')) {
          const pNode = m.a[0].a[0], p = dateArg(scalar(pNode), pNode), q = m.a[1];
          const by = q.k === 'lit' && Number.isInteger(q.v) ? q.v - 1 : null;
          return by === 0 ? `last_day(${p})` : `last_day(${p} + to_months(${by ?? `CAST(round(${scalar(q)}) - 1 AS INTEGER)`}))`;
        }
      }
    }
  }
  binaryText = true;
  // (An ICU key costs more than a join: half the time of a chart's 40,000 rows of 500 names, #68.)
  keyTextsOnce = true;
  textSortKey(sql, culture) {
    // ASCII's symbols in their code points' order, as Power BI sorts them (" leading", "#tag",
    // "$5", "(x)", "@at", "~t": adv-ty-sort-text-punctuation): each as the symbol ICU ranks in
    // its place (ICU's own order: , ; : ! ? . " ( ...).
    // A text's first 4,096 characters keyed, the rest after as it is: the order of texts that
    // differ in their first 4,096 is the key's; a key of a 32,764-character text computed at each
    // comparison is what made RANKX of long texts slow (adv-fe-data-long-text-sort-and-rank).
    const raw = `CAST(${sql} AS VARCHAR)`;
    const locale = this.str(culture.replaceAll('-', '_')), text = `translate(lower(left(${raw}, 4096)), ${this.str(SYMBOLS)}, ${this.str(ICU_SYMBOLS)})`;
    const rest = `CASE WHEN strlen(${raw}) > 4096 THEN '01' || lower(substr(${raw}, 4097)) ELSE '' END`;
    // Word sorting ignores hyphens and apostrophes at the primary level. Prefer the
    // unpunctuated spelling on ties, then distinguish the original spellings.
    // (The text and its word computed once, bound: they are read four times.)
    return `[[icu_sort_key(dax_w, ${locale}) || '00' || CASE WHEN dax_w = dax_k THEN '0' ELSE '1' END || icu_sort_key(dax_k, ${locale}) FOR dax_w IN [translate(dax_k, '-''', '')]][1] FOR dax_k IN [${text}]][1] || ${rest}`;
  }
  // Text with its letters of ASCII upper case, the others as they are (upper() raises them all);
  // a constant's raised here.
  // (Text of ASCII alone, as many bytes as characters, by upper(): translate() takes 350 ns a row,
  // a second over TPC-DS SF1's store sales. A long expression, written once, by translate().)
  asciiUpper(sql, v) {
    if (typeof v === 'string') return this.str(v.replace(/[a-z]+/g, m => m.toUpperCase()));
    const t = `translate(${sql}, 'abcdefghijklmnopqrstuvwxyz', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')`;
    return sql.length > 160 ? t : `CASE WHEN strlen(${sql}) = length(${sql}) THEN upper(${sql}) ELSE ${t} END`;
  }
  // Equal to constants of ASCII alone: text as many bytes as characters (ASCII too) whose upper()
  // is theirs. (upper() alone makes an I of ı and an S of ſ. It is asked first: the lengths are then
  // of the few rows it keeps, where a CASE for each constant reads every row of a fact.)
  asciiEq(op, col, lits) {
    const x = this.comparedText(col), up = lits.map(v => this.str(v.toUpperCase()));
    const eq = `(upper(${x}) ${op === 'in' ? `IN (${up.join(', ')})` : `= ${up[0]}`} AND strlen(${x}) = length(${x}))`;
    return op === 'ne' ? `(NOT ${eq})` : eq;
  }
  // Text grouped as Power BI compares it (DISTINCT and GROUP BY of text a query makes), and a
  // group's first spelling.
  valuesList = true;
  foldText(sql) { return this.asciiUpper(`CAST(${sql} AS VARCHAR)`); }
  firstOf(sql, order) { return `first(${sql} ORDER BY ${order})`; }
  distinctOn(on, cols, inner, order) { return `SELECT DISTINCT ON (${on.join(', ')}) ${cols.join(', ')} FROM (${inner}) AS dax_d ORDER BY ${on.join(', ')}, ${order}`; }
  // A comparison with a NaN operand: true for <>, else false (IEEE's, Power BI's).
  nanCompare(cmp, xs, ne) { return `(CASE WHEN ${xs.map(v => `isnan(${v})`).join(' OR ')} THEN ${ne ? 'TRUE' : 'FALSE'} ELSE ${cmp} END)`; }
  // A parameter as DuckDB binds one ($1, $name), cast to its type: whatever is bound, the SQL
  // reads it as the value it is compared with.
  param(v, t) { return this.cast(v, t === 'date' ? 'datetime' : t); }


  // / divides as DOUBLE already.
  div(a, b) { return `(${a} / ${b})`; }
  // DAX's runtime error, typed: DuckDB's error() is a NULL constant to its planner, which folds
  // error(..) * 2 to NULL without raising it (patterns blind20261207x47749403849-0052: "Total" * 2
  // was blank, Power BI's error).
  err(msg, t) { return this.type(t) ? `CAST(error(${msg}) AS ${this.type(t)})` : `error(${msg})`; }

  // As DAX converts: 3.0 as "3", 0.1 + 0.2 as "0.3" (15 digits), 1E+20; a date as 1/5/2024, with
  // the time when it is not midnight; TRUE as "TRUE".
  text(sql, t) {
    if (t === 'double' || t === 'decimal') return generalNumber(sql, t);
    if (t === 'datetime' || t === 'date') return safeInline(sql) ? `(${generalDate(sql)})` : `[${generalDate('dax_tv')} FOR dax_tv IN [${sql}]][1]`;
    return super.text(sql, t);
  }

  series(start, end, step, t) {
    if (t === 'datetime') return `(SELECT CAST(unnest(generate_series(CAST(${start} AS TIMESTAMP), CAST(${end} AS TIMESTAMP), INTERVAL (${step}) DAY)) AS DATE) AS v)`;
    if (t === 'int') return `(SELECT unnest(generate_series(${start}, ${end}, ${step})) AS v)`;
    // A step with a fraction: start + step * i.
    return `(SELECT ${start} + ${step} * i AS v FROM range(0, CAST(floor((${end} - (${start})) / (${step})) AS BIGINT) + 1) r(i))`;
  }

  fn(name, a, nodes = []) {
    if (name.startsWith('dax_')) {
      if (name === 'dax_format_number') return formatNumber(a[0], JSON.parse(nodes[1].v), nodes[0].t, nodes[2].v);
      if (name === 'dax_format_date') return formatDate(a[0], JSON.parse(nodes[1].v), nodes[2].v);
      // HASH: each value with its type; text as DAX compares it (no case, no trailing spaces).
      if (name === 'dax_hash') return `CAST(hash(${a.map((v, i) => {
        const t = nodes[i]?.t ?? 'variant';
        return `${this.str(t)}, ${t === 'string' ? `rtrim(lower(${v}), ' ')` : v}`;
      }).join(', ')}) >> 1 AS BIGINT)`;
      const sql = mathSQL(name, a) ?? serializeSQL(this, name, a, nodes) ?? financialSQL(name, a, nodes) ?? statisticalSQL(name, a, nodes);
      if (sql != null) return sql;
    }
    // A text function given a number reads it as text, as DAX converts it.
    const TEXT = { left: [0], right: [0], mid: [0], len: [0], upper: [0], lower: [0], trim: [0], trim_ends: [0], substitute: [0, 1, 2], replace: [0, 3],
      search: [0, 1], find: [0, 1], rept: [0], exact: [0, 1], unicode: [0], containsstring: [0, 1], containsstringexact: [0, 1],
      pathlength: [0], pathitem: [0], pathitemreverse: [0], pathcontains: [0, 1] };
    if (TEXT[name]) a = a.map((v, i) => (TEXT[name].includes(i) && nodes[i] && nodes[i].t !== 'string' && nodes[i].t !== 'blank' ? this.text(v, nodes[i].t) : v));
    const [x, y, z, w] = a;
    switch (name) {
      case 'isblank': return `(${x} IS NULL)`;
      case 'isnan': return `isnan(${x})`;
      case 'coalesce': return `COALESCE(${a.join(', ')})`;
      case 'greatest': return `greatest(${a.join(', ')})`;
      case 'least': return `least(${a.join(', ')})`;
      case 'divide': return a.length === 2 ? `(${x} / NULLIF(${y}, 0))`
        : `CASE WHEN COALESCE(${y}, 0) = 0 THEN ${z} ELSE ${x} / ${y} END`;
      // A fixed decimal over a whole number: the exact quotient of ten-thousandths, rounded half
      // away from zero. Over 0 (or, for /, a blank): as / and DIVIDE do with any number.
      case 'cydiv': case 'cydivide': {
        const body = (n, d) => {
          const zero = name === 'cydiv' ? `CAST(sign(${n}) AS DOUBLE) / 0` : z ?? 'NULL';
          return `CASE WHEN COALESCE(${d}, 0) = 0 THEN ${zero}
          ELSE sign(${n}) * sign(${d}) * ((2 * abs(${n}) + abs(${d})) // (2 * abs(${d}))) / 10000 END`;
        };
        if (safeInline(x) && safeInline(y)) return `(${body(`CAST(round(${x} * 10000) AS HUGEINT)`, `CAST(${y} AS HUGEINT)`)})`;
        return `[${body('dax_q.n', 'dax_q.d')}
          FOR dax_q IN [{'n': CAST(round(${x} * 10000) AS HUGEINT), 'd': CAST(${y} AS HUGEINT)}]][1]`;
      }
      case 'iseven': return `(CAST(trunc(${x}) AS BIGINT) % 2 = 0)`;
      case 'isodd': return `(CAST(trunc(${x}) AS BIGINT) % 2 <> 0)`;
      case 'error': return `error(${x})`;
      case 'row': return `row(${a.join(', ')})`;
      // math
      case 'abs': case 'sign': case 'sqrt': case 'exp': case 'ln': case 'log10': case 'gcd': case 'lcm':
        return `${name}(${a.join(', ')})`;
      case 'log': return `(ln(${x}) / ln(${y}))`;
      case 'power': return `power(${x}, ${y})`;
      case 'mod': return `(${x} - ${y} * floor(${x} / ${y}))`;
      case 'quotient': return `CAST(trunc(${x} / ${y}) AS BIGINT)`;
      case 'round': return `round(${x}, CAST(${y} AS INTEGER))`;
      // A fixed decimal: four places, within a 64-bit count of ten-thousandths.
      case 'checked_currency': return x; // result() already wrapped the product.
      // The signed count already fits. No second wrap of the rescaled amount.
      case 'currency_from_ticks': return `CAST((${x} * 0.0001) AS DECIMAL(19,4))`;
      case 'currency': {
        const body = v => `CASE WHEN abs(${v}) >= 922337203685477.5808 THEN error('DAX: the result of a conversion or arithmetic operation is too large or too small for a fixed decimal number')
        ELSE round(${v}, 4) END`;
        return safeInline(x) ? `(${body(x)})` : `[${body('dax_c')} FOR dax_c IN [${x}]][1]`;
      }
      // The value scaled to the digit that is kept is read to 15 significant digits before it is
      // cut, as Power BI does: 0.29 * 100 is 28.999999999999996 in binary, and ROUNDDOWN(0.29, 2)
      // is 0.29, not 0.28. The same for a multiple: 0.3 / 0.1 is 2.9999999999999996.
      case 'roundup': return `(sign(${x}) * ceil(${g15(`abs(${x}) * power(10, ${y})`)}) / power(10, ${y}))`;
      case 'rounddown': case 'trunc': return `(trunc(${g15(`${x} * power(10, ${y})`)}) / power(10, ${y}))`;
      case 'int': return `CAST(floor(${x}) AS BIGINT)`;
      case 'ceiling': return y ? `(ceil(${g15(`${x} / ${y}`)}) * ${y})` : `ceil(${x})`;
      case 'floor': return y ? `(floor(${g15(`${x} / ${y}`)}) * ${y})` : `floor(${x})`;
      case 'mround': return `(round(${g15(`${x} / ${y}`)}) * ${y})`;
      case 'rand': return 'random()';
      case 'randbetween': return `CAST(floor(random() * (${y} - ${x} + 1)) + ${x} AS BIGINT)`;
      // n! as a double: 1 * 2 * .. * n in that order (exact to 22!, which DuckDB's HUGEINT
      // factorial would overflow at 34!).
      // Multiplied from n down, as Power BI does (FACT(25) is 1.5511210043330984E+25, not …986).
      case 'fact': return `coalesce(list_product(CAST(range(CAST(${x} AS BIGINT), 0, -1) AS DOUBLE[])), 1)`;
      case 'even': return `CAST(sign(${x}) * ceil(abs(${x}) / 2) * 2 AS BIGINT)`;
      case 'odd': return `CAST(sign(${x}) * (ceil((abs(${x}) + 1) / 2) * 2 - 1) AS BIGINT)`;
      case 'value': return `CAST(${x} AS DOUBLE)`;
      // Text as a date and time: ISO, or as en-US writes one (3/5/2024, March 5, 2024, 29-Feb-2024,
      // with a time); a blank where it is none (the plan raises DAX's error there).
      case 'parse_datetime': {
        const tv = `trim(${x})`;
        return safeInline(x) ? `(${enUsDate('', tv)})` : `[${enUsDate('')} FOR dax_d IN [${tv}]][1]`;
      }
      case 'cast': {
        const t = JSON.parse(y.replace(/^'|'$/g, '"'));
        // Text as a date: ISO, or as en-US writes one (3/5/2024, March 5, 2024, with a time).
        if (t === 'datetime' && nodes[0]?.t === 'string')
          return safeInline(x) ? `(${enUsDate(`, CAST(${x} AS TIMESTAMP)`, x)})` : `[${enUsDate(', CAST(dax_d AS TIMESTAMP)')} FOR dax_d IN [${x}]][1]`;
        return this.cast(x, t);
      }
      // text
      case 'left': return `left(${x}, ${y ?? 1})`;
      case 'right': return `right(${x}, ${y ?? 1})`;
      case 'mid': return `substring(${x}, ${y}, ${z})`;
      // In UTF-16 code units, as DAX counts: a character past U+FFFF is two (LEN of an emoji is
      // 2). Only a text with a character of four bytes in UTF-8 (three more than its count of
      // characters, at least) is searched for them.
      case 'len': {
        const n = v => `(length(${v}) + CASE WHEN strlen(${v}) - length(${v}) >= 3 THEN length(regexp_replace(${v}, '[^\\x{10000}-\\x{10FFFF}]', '', 'g')) ELSE 0 END)`;
        return safeInline(x) ? n(x) : `[${n('dax_l')} FOR dax_l IN [${x}]][1]`;
      }
      // (ß kept: DuckDB's upper makes it ẞ, Power BI's UPPER("straße") is "STRAßE".)
      case 'upper': return `array_to_string(list_transform(string_split(${x}, 'ß'), lambda dax_u: upper(dax_u)), 'ß')`;
      case 'lower': return `lower(${x})`;
      case 'trim': return `regexp_replace(trim(${x}, ' '), ' {2,}', ' ', 'g')`;
      case 'trim_ends': return `trim(${x}, ' ')`;
      case 'substitute': {
        if (w === undefined) return `replace(${x}, ${y}, ${z})`;
        // The w-th occurrence only: it starts after the first w pieces of the text split on the
        // old text, and the w - 1 old texts between them (the text and the old text are bound
        // once). Unchanged with fewer occurrences.
        const n = `CAST(trunc(${w}) AS BIGINT)`;
        const before = `CAST(list_sum([length(dax_e) FOR dax_e IN dax_p[1:${n}]]) + (${n} - 1) * length(dax_s[2]) AS BIGINT)`;
        const body = `CASE WHEN ${n} < 1 THEN error('SUBSTITUTE: the instance number must be 1 or more')
          WHEN dax_s[2] = '' OR ${n} >= len(dax_p) THEN dax_s[1]
          ELSE left(dax_s[1], ${before}) || ${z} || substring(dax_s[1], ${before} + length(dax_s[2]) + 1) END`;
        return `[[${body} FOR dax_p IN [string_split(dax_s[1], dax_s[2])]][1] FOR dax_s IN [[${x}, ${y}]]][1]`;
      }
      case 'replace': return `(left(${x}, ${y} - 1) || ${w} || substring(${x}, ${y} + ${z}))`;
      case 'search': case 'find': {
        const low = s => (name === 'search' ? `lower(${s})` : s);
        const pos = `instr(${low(`substring(COALESCE(${y}, ''), ${z})`)}, ${low(`COALESCE(${x}, '')`)})`;
        return `CASE WHEN ${pos} = 0 THEN ${w} ELSE ${pos} + ${z} - 1 END`;
      }
      case 'rept': return `repeat(${x}, CAST(${y} AS INTEGER))`;
      case 'exact': return `(COALESCE(${x}, '') = COALESCE(${y}, ''))`;
      case 'unichar': return `chr(CAST(${x} AS INTEGER))`;
      // Of "", a blank (DuckDB's is -1).
      case 'unicode': return `NULLIF(unicode(${x}), -1)`;
      case 'containsstring': return `contains(lower(COALESCE(${x}, '')), lower(COALESCE(${y}, '')))`;
      case 'containsstringexact': return `contains(COALESCE(${x}, ''), COALESCE(${y}, ''))`;
      // A path's items: "" is a path of none, and a blank path's length is blank; a position past
      // either end is blank.
      case 'pathlength': return `CASE WHEN ${x} = '' THEN 0 ELSE length(string_split(${x}, '|')) END`;
      case 'pathitem': return `CASE WHEN ${y} >= 1 THEN string_split(NULLIF(${x}, ''), '|')[CAST(${y} AS BIGINT)] END`;
      case 'pathitemreverse': return `CASE WHEN ${y} >= 1 THEN string_split(NULLIF(${x}, ''), '|')[-CAST(${y} AS BIGINT)] END`;
      case 'pathcontains': return `COALESCE(list_contains(string_split(NULLIF(${x}, ''), '|'), ${y}), FALSE)`;
      case 'combinevalues': return `concat_ws(${x}, ${a.slice(1).map((v, i) => `COALESCE(${nodes[i + 1] ? this.text(v, nodes[i + 1].t) : `CAST(${v} AS VARCHAR)`}, '')`).join(', ')})`;
      case 'format_date': return formatDate(x, JSON.parse(nodes[1].v));
      case 'format_number': return formatNumber(x, JSON.parse(nodes[1].v), nodes[0].t);
      case 'date_serial': return dateSerial(x);
      case 'serial_date': return serialDate(x);
      // dates
      case 'date': return `CAST(make_date(CAST(${x} AS BIGINT), 1, 1) + to_months(CAST(round(${y}) AS INTEGER) - 1) + to_days(CAST(round(${z}) AS INTEGER) - 1) AS DATE)`;
      // A time is a date and time on day zero (1899-12-30), as in DAX.
      // Hours past 23, minutes and seconds past 59 carry, and the day they make is dropped.
      case 'time': return `(TIMESTAMP '1899-12-30' + to_microseconds(CAST(round(((CAST(${x} AS BIGINT) * 3600 + CAST(${y} AS BIGINT) * 60 + CAST(${z} AS DOUBLE)) % 86400) * 1000000) AS BIGINT)))`;
      // A date and time plus another: the second's time since day zero added to the first.
      case 'add_datetimes': {
        const z0 = "TIMESTAMP '1899-12-30'", T = v => `COALESCE(CAST(${v} AS TIMESTAMP), ${z0})`;
        return `CASE WHEN ${x} IS NULL AND ${y} IS NULL THEN NULL ELSE ${T(x)} + (${T(y)} - ${z0}) END`;
      }
      case 'year': case 'month': case 'day': case 'quarter':
        return `${name}(${dateArg(x, nodes[0])})`;
      case 'hour': case 'minute': case 'second':
        return `${name}(${tsArg(x, nodes[0])})`;
      case 'weekday': {
        const d = dateArg(x, nodes[0]);
        return `CASE CAST(${y} AS INTEGER) WHEN 2 THEN isodow(${d}) WHEN 3 THEN isodow(${d}) - 1 ELSE dayofweek(${d}) + 1 END`;
      }
      case 'weeknum': {
        const d = dateArg(x, nodes[0]);
        return `CASE WHEN CAST(${y} AS INTEGER) = 21 THEN weekofyear(${d})
          WHEN CAST(${y} AS INTEGER) = 2 THEN CAST(floor((dayofyear(${d}) - 1 + isodow(make_date(year(${d}), 1, 1)) - 1) / 7) + 1 AS BIGINT)
          ELSE CAST(floor((dayofyear(${d}) - 1 + dayofweek(make_date(year(${d}), 1, 1))) / 7) + 1 AS BIGINT) END`;
      }
      case 'eomonth': return `last_day(${dateArg(x, nodes[0])} + to_months(CAST(round(${y}) AS INTEGER)))`;
      case 'add_interval': {
        const u = unit(z);
        // A date moved by days or months stays a DATE (DATE + INTERVAL is a TIMESTAMP, and a
        // TIMESTAMP compared with a date column casts the column, which no hash join takes).
        const d = u === 'HOUR' || u === 'MINUTE' || u === 'SECOND' ? tsArg(x, nodes[0]) : dateArg(x, nodes[0]);
        const asDate = v => (nodes[0]?.t === 'date' ? `CAST(${v} AS DATE)` : v);
        // (A constant number of them as it is.)
        const whole = v => (/^-?\d{1,9}$/.test(y) ? y : `CAST(${v} AS INTEGER)`), months = whole(`round(${y})`);
        if (u === 'DAY') return asDate(`(${d} + to_days(${whole(y)}))`);
        if (u === 'WEEK') return asDate(`(${d} + to_days(7 * ${whole(y)}))`);
        if (u === 'MONTH') return asDate(`(${d} + to_months(${months}))`);
        if (u === 'QUARTER' || u === 'YEAR') return asDate(`(${d} + to_months(${u === 'YEAR' ? 12 : 3} * ${months}))`);
        return `(${d} + INTERVAL (${y}) ${u})`;
      }
      case 'datediff': {
        const u = unit(z).toLowerCase();
        // Weeks that start on Sunday (as SQL Server's DATEDIFF counts them).
        if (u === 'week') {
          const dx = dateArg(x, nodes[0]), dy = dateArg(y, nodes[1]);
          return `(date_diff('day', CAST(${x} AS DATE) - CAST(dayofweek(${dx}) AS INTEGER), CAST(${y} AS DATE) - CAST(dayofweek(${dy}) AS INTEGER)) // 7)`;
        }
        const arg = u === 'hour' || u === 'minute' || u === 'second' ? tsArg : dateArg;
        return `date_diff('${u}', ${arg(x, nodes[0])}, ${arg(y, nodes[1])})`;
      }
      // (Of a blank constant, the error IFERROR takes out of DATEVALUE's: DuckDB types no NULL.)
      case 'start_of': return x === 'NULL' ? 'CAST(NULL AS DATE)' : `CAST(date_trunc('${unit(y).toLowerCase()}', ${dateArg(x, nodes[0])}) AS DATE)`;
      case 'end_of': {
        const u = unit(y);
        if (u === 'MONTH') return `last_day(${dateArg(x, nodes[0])})`;
        if (u === 'DAY') return `CAST(${x} AS DATE)`;
        return `CAST(date_trunc('${u.toLowerCase()}', ${dateArg(x, nodes[0])}) + to_months(${u === 'YEAR' ? 12 : 3}) - to_days(1) AS DATE)`;
      }
      case 'today': return 'current_date';
      case 'now': return 'CAST(now() AS TIMESTAMP)';
      case 'utctoday': return "CAST(timezone('UTC', now()) AS DATE)";
      case 'utcnow': return "timezone('UTC', now())";
    }
    return super.fn(name, a);
  }

  // SUM(BIGINT) has a 128-bit accumulator. Rescale once per group, not once per row.
  printAgg(a) {
    return a.fn === 'sum' && a.extra?.t === 'decimal' && a.arg?.op === 'defined' && a.arg.name === 'currency_from_ticks'
      ? { ...a, fn: 'sum_ticks', arg: a.arg.a[0] } : a;
  }

  agg(fn, x, extra = {}) {
    const f = extra.filter ? ` FILTER (WHERE ${extra.filter})` : '';
    switch (fn) {
      case 'ordered_sum': return `SUM(${x} ORDER BY ${extra.order.join(', ')})${f}`;
      // extra.exact: a sum of floating-point values as a DECIMAL's, the same in any order (a
      // measure written twice and compared: a RANKX's row and the rows it ranks); extra.keep: left
      // the DECIMAL it is, for another exact sum to add.
      case 'sum_ticks': return currency(`(SUM(${x})${f} * 0.0001)`);
      case 'sum': if (extra.t === 'decimal') return currency(`SUM(${x}${extra.order?.length ? ` ORDER BY ${extra.order.join(', ')}` : ''})${f}`);
        if (extra.order?.length) return `SUM(${x} ORDER BY ${extra.order.join(', ')})${f}`;
        return extra.exact && extra.t === 'double'
        ? (extra.keep ? `SUM(CAST(${x} AS DECIMAL(38,15)))${f}` : `CAST(SUM(CAST(${x} AS DECIMAL(38,15)))${f} AS DOUBLE)`)
        : `SUM(${x})${f}`;
      // A sum of fixed decimals (x is the value before it is made one): each rounded to four
      // places, and an error if one is out of range, as currency() does row by row; the range
      // checked once, on the largest.
      case 'sum_currency': return `CASE WHEN MAX(abs(${x}))${f} >= 922337203685477.5808 THEN error('DAX: the result of a conversion or arithmetic operation is too large or too small for a fixed decimal number') ELSE SUM(round(${x}, 4))${f} END`;
      case 'avg': return extra.exact && extra.t === 'double' ? `CAST(AVG(CAST(${x} AS DECIMAL(38,15)))${f} AS DOUBLE)` : `AVG(${x})${f}`;
      case 'min': return `MIN(${x})${f}`;
      case 'max': return `MAX(${x})${f}`;
      case 'count': return `NULLIF(COUNT(${x})${f}, 0)`;
      case 'count0': return `COUNT(${x})${f}`;
      case 'countrows': return `NULLIF(COUNT(*)${f}, 0)`;
      // DAX counts a blank as a value.
      case 'dcount': return `(COUNT(DISTINCT ${x})${f} + MAX(CASE WHEN ${x} IS NULL THEN 1 ELSE 0 END)${f})`;
      case 'dcount0': return `COUNT(DISTINCT ${x})${f}`;
      case 'dcountnb': return `NULLIF(COUNT(DISTINCT ${x})${f}, 0)`;
      case 'countblank': return `NULLIF(COUNT(*) FILTER (WHERE ${x} IS NULL${extra.filter ? ` AND ${extra.filter}` : ''}), 0)`;
      case 'hasone': return `COALESCE(COUNT(DISTINCT ${x})${f} + MAX(CASE WHEN ${x} IS NULL THEN 1 ELSE 0 END)${f} = 1, FALSE)`;
      // As Power BI multiplies: the size from the sum of logarithms (PRODUCT of 1..5 and 2 is
      // 239.99999999999997), a fixed decimal's of the whole number of ten-thousandths it holds;
      // the sign from the negatives counted, 0 when one is 0.
      case 'product': {
        const where = c => `COUNT(*) FILTER (WHERE ${c}${extra.filter ? ` AND ${extra.filter}` : ''})`;
        const size = extra.argT === 'decimal'
          ? `exp(SUM(ln(abs(CAST(${x} AS DOUBLE)) * 10000))${f} - COUNT(${x})${f} * ln(10000))`
          : `exp(SUM(ln(abs(CAST(${x} AS DOUBLE))))${f})`;
        return `CASE WHEN COUNT(${x})${f} = 0 THEN NULL WHEN ${where(`${x} = 0`)} > 0 THEN 0 ELSE (1 - 2 * (${where(`${x} < 0`)} % 2)) * ${size} END`;
      }
      case 'median': return `median(${x})${f}`;
      case 'stdev_s': return `stddev_samp(${x})${f}`;
      case 'stdev_p': return `stddev_pop(${x})${f}`;
      case 'var_s': return `var_samp(${x})${f}`;
      case 'var_p': return `var_pop(${x})${f}`;
      case 'concat': return `string_agg(COALESCE(${x}, ''), ${extra.delim}${extra.order?.length ? ` ORDER BY ${extra.order.join(', ')}` : ''})${f}`;
      // The value at rank k(n - 1) + 1 (INC) or k(n + 1) (EXC) of the n values in order,
      // between the two around it as that rank is between theirs. A column's blanks are left
      // out (pct_); an expression's are values too (pctx_): they count in n and come first. A
      // rank on a blank is blank; between a blank and a value, the blank is 0 (between two
      // blanks, blank). A rank outside 1..n is an error, as in DAX (for EXC, k outside
      // 1/(n + 1)..n/(n + 1)); no values give blank. The sorted values and the rank are bound once.
      case 'pct_inc': case 'pct_exc': case 'pctx_inc': case 'pctx_exc': {
        const inc = fn.endsWith('_inc'), i = 'CAST(floor(dax_r) AS BIGINT)', k = `COALESCE(${extra.k}, 0)`;
        const r = inc ? `${k} * (len(dax_l) - 1) + 1` : `${k} * (len(dax_l) + 1)`;
        const range = inc ? 'PERCENTILE.INC: k must lie in 0..1' : 'PERCENTILE.EXC: k must lie in 1/(n + 1)..n/(n + 1)';
        const lo = `COALESCE(dax_l[${i}], 0)`;
        const body = `CASE WHEN len(dax_l) = 0 THEN NULL
          WHEN dax_r < 1 OR dax_r > len(dax_l) THEN error('${range}')
          WHEN dax_r = ${i} THEN dax_l[${i}]
          ELSE ${lo} + (dax_r - ${i}) * (dax_l[${i} + 1] - ${lo}) END`;
        const keep = fn.startsWith('pctx_') ? f
          : ` FILTER (WHERE ${x} IS NOT NULL${extra.filter ? ` AND ${extra.filter}` : ''})`;
        return `[[${body} FOR dax_r IN [${r}]][1] FOR dax_l IN [COALESCE(list(${x} ORDER BY ${x} ASC NULLS FIRST)${keep}, [])]][1]`;
      }
    }
    return super.agg(fn, x);
  }
}

function unit(sqlStr) {
  const u = UNIT_SQL[String(sqlStr).replace(/'/g, '').toLowerCase()];
  if (!u) throw new Error(`unknown unit ${sqlStr}`);
  return u;
}
