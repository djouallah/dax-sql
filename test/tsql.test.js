// The T-SQL dialect, as text: every conformance query compiles to T-SQL (or is refused as
// ERROR), and none of what Fabric's T-SQL lacks is in it. Whether its answers are DAX's is
// the conformance suite's, run on a Fabric SQL endpoint (conformance/engines/dax-sql-tsql).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCompiler, DuckDBDialect, TSqlDialect } from '../src/index.js';
import { tmslToModel } from '../formats/tmsl.js';
import { loadQueries, modelDir } from '../conformance/tools/suite.mjs';
import { QUERIES as SQLBI_QUERIES } from '../conformance/tools/sqlbi/queries.mjs';

// Outside string literals and quoted names.
const code = sql => sql.replace(/'(?:[^']|'')*'|"(?:[^"]|"")*"/g, "''");
const LACKS = [
  [/\bNULLS\s+(FIRST|LAST)\b/i, 'NULLS FIRST/LAST'],
  [/\bLATERAL\b/i, 'LATERAL'],
  [/\bFILTER\s*\(\s*WHERE\b/i, 'FILTER (WHERE'],
  [/\bMATERIALIZED\b/i, 'MATERIALIZED'],
  [/::/, '::'],
  [/\b(TRUE|FALSE)\b/i, 'a boolean literal'],
  [/\bLIMIT\b/i, 'LIMIT'],
  [/\bRECURSIVE\b/i, 'WITH RECURSIVE'],
  [/\b(DATE|TIMESTAMP)\s+''/i, 'a DATE literal'],
];

const ALL_QUERIES = loadQueries({});

test('comparisons of exceptional doubles are resolved before FLOAT loses their values', () => {
  const c = createCompiler({ tables: [] }, { dialect: 'tsql' });
  const { sql } = c.compile(`DEFINE VAR n = 0 / 0
    EVALUATE ROW("eq", n = n, "blank", ISBLANK(n), "label", IF(n = n, "num", "nan"),
      "overflow", 1E308 * 10 > 1E308, "underflow", 1E-300 * 1E-300)`);
  assert.doesNotMatch(sql, /1e[+-]30[08]/i);
  assert.match(sql, /WHEN 1 = 0 THEN CAST\(1 AS BIT\)/);
  assert.match(sql, /WHEN 1 = 0 THEN 'num' ELSE 'nan'/);
});

test('every conformance query is T-SQL with nothing Fabric lacks, or refused by name', () => {
  const compilers = new Map();
  let compiled = 0;
  for (const q of ALL_QUERIES) {
    if (!compilers.has(q.model)) {
      const bim = JSON.parse(readFileSync(`${modelDir(q.model)}/model.bim`, 'utf8'));
      compilers.set(q.model, createCompiler(tmslToModel(bim), { dialect: 'tsql' }));
    }
    let sql;
    try {
      ({ sql } = compilers.get(q.model).compile(q.dax));
    } catch (e) {
      // DAX the compiler refuses on DuckDB too (an error query), or what T-SQL can't write.
      if (e.name === 'DaxError') continue;
      throw new Error(`${q.model}/${q.family}/${q.id}: ${e.message}`);
    }
    compiled++;
    const clean = code(sql);
    for (const [re, what] of LACKS) assert.doesNotMatch(clean, re, `${q.model}/${q.family}/${q.id} writes ${what}:\n${sql}`);
    // No (SELECT *, ... AS xN, ... FROM ...) layer may reference a sibling alias xN defined in the same SELECT list.
    for (let pos = 0; (pos = clean.indexOf('(SELECT *, ', pos)) >= 0; pos += 11) {
      let depth = 0, i = pos + 11;
      for (; i < clean.length; i++) {
        const ch = clean[i];
        if (ch === '(') depth++;
        else if (ch === ')') { if (depth === 0) break; depth--; }
        else if (depth === 0 && clean.startsWith(' FROM ', i)) break;
      }
      const list = clean.slice(pos + 11, i);
      for (const m of list.matchAll(/\bAS (x\d+)\b/g)) {
        assert.equal((list.match(new RegExp(`\\b${m[1]}\\b`, 'g')) ?? []).length, 1, `${q.model}/${q.family}/${q.id} references sibling alias ${m[1]} in same SELECT`);
      }
    }
  }
  assert.ok(compiled > 1000, `${compiled} compiled`);
});

test("a whole-number blank is typed, and text compares as Power BI's does (ASCII letters folded, compared exactly)", () => {
  const bim = { model: { tables: [{ name: 'T', columns: [{ name: 'a', dataType: 'string', sourceColumn: 'a' }, { name: 'n', dataType: 'int64', sourceColumn: 'n' }],
    partitions: [{ source: { type: 'entity', entityName: 'T' } }] }] } };
  const c = createCompiler(tmslToModel(bim), { dialect: 'tsql' });
  const { sql } = c.compile('EVALUATE FILTER(T, T[a] = "x" && T[n] <> BLANK())');
  assert.match(sql, /UPPER\(\w+\) COLLATE Latin1_General_100_BIN2_UTF8 = 'X' COLLATE Latin1_General_100_BIN2_UTF8 AND DATALENGTH\(CAST\(\w+ AS VARCHAR\(MAX\)\)\) = 1/);
  assert.doesNotMatch(code(sql), /\b(TRUE|FALSE)\b/);
  const { sql: nonAscii } = c.compile('EVALUATE FILTER(T, T[a] = "éa")');
  assert.match(nonAscii, /TRANSLATE\(CAST\(\w+ AS VARCHAR\(MAX\)\) COLLATE Latin1_General_100_BIN2_UTF8/);
});

test('T-SQL breaks text ordering ties by trailing spaces, including for non-strict comparisons', () => {
  const sql = compileAs('contoso', `EVALUATE ROW("a", "" < " ", "b", "a " <= "a", "c", "x " >= "x")`);
  for (const op of ['<', '<=', '>=']) {
    assert.ok(sql.includes(`_UTF8 ${op[0]} CAST(`));
    assert.ok(sql.includes(`_UTF8)) ${op} (LEN(`));
  }
});

test('scaling currency by a whole number keeps all 15 integer digits', () => {
  const tables = [{ name: 'T', columns: [{ name: 'Money', type: 'decimal' }] }];
  const c = createCompiler({ tables }, { dialect: 'tsql', castOutput: false });
  const q = expr => c.compile(`EVALUATE SELECTCOLUMNS(T,"v",${expr})`).sql;
  assert.doesNotMatch(q('T[Money]/1.1'), /CAST\(_c\d+ AS DECIMAL\(18,4\)\)/i);
  assert.match(q('T[Money]*T[Money]'), /DECIMAL\(18,4\)/i);
});

test('the default is DuckDB', () => {
  const bim = { model: { tables: [{ name: 'T', columns: [{ name: 'a', dataType: 'string', sourceColumn: 'a' }], partitions: [{ source: { type: 'entity', entityName: 'T' } }] }] } };
  assert.equal(createCompiler(tmslToModel(bim)).dialect.name, 'duckdb');
  assert.equal(createCompiler(tmslToModel(bim), { dialect: 'tsql' }).dialect.name, 'tsql');
});

// What Fabric computes again at each copy (a CTE at each name, a subquery written twice) is
// written once.
// dialect null: DuckDB's.
const compileAs = (model, dax, dialect = 'tsql', o = {}) => {
  const bim = JSON.parse(readFileSync(`${modelDir(model)}/model.bim`, 'utf8'));
  return createCompiler(tmslToModel(bim), { dialect: dialect ?? 'duckdb', ...o }).compile(dax).sql;
};
const query = (id, model = null) => ALL_QUERIES.find(q => q.id === id && (!model || q.model === model));
const reads = (sql, table) => sql.split(`FROM "${table}"`).length - 1;

test('SUMMARIZECOLUMNS reads its one fused group once, not joined to itself', () => {
  const q = query('bench-narrow-one-measure');
  assert.equal(reads(compileAs(q.model, q.dax), 'store_sales'), 1);
});

test("a VAR's filter table of a column's values is its conditions, constants a list", () => {
  const dax = `DEFINE VAR F = FILTER(KEEPFILTERS(VALUES(catalog_sales[cache_buster])), catalog_sales[cache_buster] < 2)
    VAR S = TREATAS({"AR", "CA"}, customer_address[ca_state])
    EVALUATE SUMMARIZECOLUMNS(date_dim[d_year], F, S, "q", [Catalog Sales Quantity])`;
  for (const dialect of ['tsql', null]) {
    const sql = compileAs('tpcds', dax, dialect);
    assert.equal(reads(sql, 'catalog_sales'), 1, sql);
    assert.match(sql, /"cache_buster" < 2 OR \w+\."cache_buster" IS NULL|\((_c\d+) < 2\) OR \(\1 IS NULL\)/);
    // (T-SQL: each constant an equality of its own, its length counted: = ignores trailing spaces there.)
    assert.match(sql, dialect ? /= 'AR'[^]*= 'CA'/ : /IN \('AR', 'CA'\)/);
  }
});

test('a value that a function names twice is written once: fixed decimals nested stay small', () => {
  const q = query('check-measure-average-price-change');
  assert.ok(compileAs(q.model, q.dax).length < 2.5 * compileAs(q.model, q.dax, 'duckdb').length);
});

test("a measure in a column and in another's DIVIDE is one subquery of the row", () => {
  const q = query('paper-q4-catalog-yoy-ar');
  // The quantity's group and last year's quantity (it was in three places) read one grouping of
  // the fact, the dates of both years; without the blank row's check, which reads the fact too.
  assert.equal(reads(compileAs(q.model, q.dax, 'tsql', { assumeIntegrity: true }), 'catalog_sales'), 1);
  // On DuckDB too.
  assert.equal(reads(compileAs(q.model, q.dax, null, { assumeIntegrity: true }), 'catalog_sales'), 1);
});

test('T-SQL = takes " " for "": an empty search text is told by its length, and EXACT by lengths of one type', () => {
  const sql = compileAs('contoso', `EVALUATE ROW("f", FIND(" ", "John Smith"), "c", CONTAINSSTRING("abc", " "), "e", EXACT("Zoë", "Zoë"), "t", TIME(27, 0, 0))`);
  assert.match(sql, /CASE WHEN DATALENGTH\(COALESCE\(/);
  assert.doesNotMatch(sql, /COALESCE\([^()]*, ''\) = ''/);
  assert.match(sql, /DATALENGTH\(CAST\(COALESCE\(.*AS NVARCHAR\(MAX\)\)\) = DATALENGTH\(CAST\(/);
});

test('T-SQL: SUBSTITUTE of the n-th occurrence is n CHARINDEXes; a percentile reads its values back in order', () => {
  const sub = compileAs('contoso', `EVALUATE ROW("s", SUBSTITUTE("a-b-c", "-", "+", 2))`);
  assert.equal(sub.split('CHARINDEX(').length - 1, 2, sub);
  // An instance number below 1: DAX's error, raised when the SQL runs.
  assert.match(compileAs('contoso', `EVALUATE ROW("s", SUBSTITUTE("a-b-c", "-", "+", 0))`), /the instance number must be 1 or more/);
  const pct = compileAs('contoso', `EVALUATE ROW("p", PERCENTILE.EXC(Sales[Amount], 0.25), "q", PERCENTILEX.INC(Sales, Sales[Qty], 0.5))`);
  assert.doesNotMatch(pct, /WITHIN GROUP/);
});

test('T-SQL: FORMAT with a pattern rounds as a DECIMAL and reads a date through .NET tokens', () => {
  const sql = compileAs('contoso', `EVALUATE ROW("n", FORMAT(1.005, "0.00"), "d", FORMAT(dt"2024-01-05 15:04:09", "dd/mm/yyyy hh:nn"), "g", FORMAT(1234.5, "#,##0.0"))`);
  assert.match(sql, /FORMAT\(CAST\(.* AS FLOAT\), 'E14'\)/);
  assert.match(sql, /'dd\/MM\/yyyy HH:mm'/);
  assert.match(sql, /'#,0', 'en-US'\)/);
});

test('SUMMARIZECOLUMNS by one calculation group: compilation and export select the same plan', () => {
  const q = query('segmentation-calc-group-name-filter-ordinal-grouped');
  // A constant needs no per-item calculation. Splitting repeats it for all six items.
  const constant = `EVALUATE SUMMARIZECOLUMNS('Time Intelligence'[Ordinal], "v", 1)`;
  const bim = JSON.parse(readFileSync(`${modelDir(q.model)}/model.bim`, 'utf8'));
  for (const dialect of [new TSqlDialect(), new DuckDBDialect()]) {
    const c = createCompiler(tmslToModel(bim), { dialect });
    const sql = c.compile(q.dax).sql;
    assert.ok(sql.length < 20000);
    assert.equal(c.planSql(q.dax).sql, sql);
    const whole = c.compile(constant).sql;
    assert.equal(c.planSql(constant).sql, whole);
    dialect.splitOneGroup = 'split';
    const split = createCompiler(tmslToModel(bim), { dialect });
    const splitSql = split.compile(constant).sql;
    assert.notEqual(splitSql, whole);
    assert.equal(split.planSql(constant).sql, splitSql);
  }
});

test('T-SQL: a statement with model queries in it has one WITH at the top, an ordered one OFFSET, a UNION arm a name', () => {
  const bim = JSON.parse(readFileSync(`${modelDir('contoso')}/model.bim`, 'utf8'));
  const c = createCompiler(tmslToModel(bim), { dialect: 'tsql' });
  const q = 'SELECT Color, AGG("Sales PY") o FROM model GROUP BY ROLLUP(Color)';
  for (const text of [`SELECT t.Color FROM (${q} ORDER BY Color) AS t`, `${q} UNION ALL ${q.replace('"Sales PY"', '"Sales YTD"')}`,
    `WITH m AS (${q}) SELECT * FROM m`]) {
    const sql = code(c.compileStatement(text).sql);
    assert.equal(sql.match(/\bWITH\b/g).length, 1, text);
    assert.match(sql, /^WITH /, text);
    // Each CTE declared once, however many queries there are.
    const names = [...sql.matchAll(/(?:WITH|,)\s*([a-z]\d+) AS \(/g)].map(m => m[1]);
    assert.equal(new Set(names).size, names.length, text);
    if (/ORDER BY Color\)/.test(text)) assert.match(sql, /ORDER BY .*OFFSET 0 ROWS\s*\) AS t/, text);
    if (/UNION/.test(text)) assert.match(sql, /\) AS '' UNION ALL SELECT \* FROM \(/, text);
  }
});

test('T-SQL: statistical series, XIRR, and VALUE avoid window spools, 36-step bisection chains, and CLR TRY_PARSE', () => {
  const stat = compileAs('tpcds', query('stress-statistical-distributions', 'tpcds').dax);
  assert.doesNotMatch(code(stat), /\bSUM\s*\([^)]*\)\s*OVER\b/i);
  assert.doesNotMatch(code(stat), /\bGENERATE_SERIES\b/i);
  assert.doesNotMatch(stat, /INTO #(?:w|fn)\d+_/);
  assert.match(stat, /DECLARE @_in_w\d+ VARCHAR\(MAX\)/);
  assert.match(stat, /DECLARE @_out_w\d+ VARCHAR\(MAX\)/);
  assert.match(stat, /SELECT TOP \(1\) \* FROM OPENJSON\(/);
  assert.doesNotMatch(stat, /COALESCE\(CONVERT\(VARCHAR\(40\),/);
  // Table-free statistical queries stay a single Control-Node SELECT with no #temp table or DECLARE.
  for (const id of ['functions-t-chisq-beta', 'adv-fn-inverse-distributions-bounds', 'functions-normal-distribution']) {
    const q = query(id, 'contoso');
    const sql = compileAs('contoso', q.dax);
    assert.doesNotMatch(sql, /INTO #\w+/, `${id} should not create a #temp table`);
    assert.doesNotMatch(sql, /\bDECLARE\b/, `${id} should stay a single SELECT`);
    assert.match(sql, /SELECT TOP \(1\) \* FROM OPENJSON\(/);
  }
  // CHISQ.INV computes normalInv once (reused for k = 1 and k >= 3).
  const chi = compileAs('contoso', `EVALUATE ROW("c", CHISQ.INV(0.5, 8))`);
  assert.equal(new Set(chi.match(/st_ni\d+/g)).size, 1, chi);
  // Non-deterministic (RAND -> NEWID) source materializes #w once while still running stats locally.
  const rnd = compileAs('contoso', `EVALUATE ADDCOLUMNS(ADDCOLUMNS(VALUES(Product[Name]), "r", 0.1 + 0.8 * RAND()), "z", NORM.S.INV([r]))`);
  assert.match(rnd, /INTO #w\d+_/);
  assert.match(rnd, /DECLARE @_in_w\d+ VARCHAR\(MAX\)/);
  assert.match(rnd, /DECLARE @_out_w\d+ VARCHAR\(MAX\)/);
  const fin = compileAs('tpcds', query('stress-financial-bonds-and-xirr', 'tpcds').dax);
  assert.doesNotMatch(code(fin), /\bSUM\s*\([^)]*\)\s*OVER\b/i);
  assert.match(fin, /INTO #w\d+_/);
  assert.ok(fin.length < 35000, `expected compact financial SQL, got ${fin.length} bytes`);
  const val = compileAs('patterns', query('blind20261206x47654918857-0050', 'patterns').dax);
  assert.doesNotMatch(code(val), /\bTRY_PARSE\b/i);
  assert.match(val, /INTO #fn\d+_/);
});

test('range-filtered VALUES under EXCEPT and INTERSECT pre-aggregates MIN(Date) per key once', () => {
  const dax = `DEFINE
    MEASURE Sales[NewCust] = VAR cur = VALUES(Sales[CustKey]) VAR prev = CALCULATETABLE(VALUES(Sales[CustKey]), FILTER(ALL('Date'[Date]), 'Date'[Date] < MIN('Date'[Date]))) RETURN COUNTROWS(EXCEPT(cur, prev))
    MEASURE Sales[RetCust] = VAR cur = VALUES(Sales[CustKey]) VAR prev = CALCULATETABLE(VALUES(Sales[CustKey]), FILTER(ALL('Date'[Date]), 'Date'[Date] < MIN('Date'[Date]))) RETURN COUNTROWS(INTERSECT(cur, prev))
    EVALUATE SUMMARIZECOLUMNS('Date'[Year], "New", [NewCust], "Ret", [RetCust])`;
  const bim = {
    model: {
      tables: [
        { name: 'Sales', columns: [{ name: 'CustKey', dataType: 'int64', sourceColumn: 'CustKey' }, { name: 'OrderDate', dataType: 'dateTime', sourceColumn: 'OrderDate' }], partitions: [{ source: { type: 'entity', entityName: 'Sales' } }] },
        { name: 'Date', dataCategory: 'Time', columns: [{ name: 'Date', dataType: 'dateTime', isKey: true, sourceColumn: 'Date' }, { name: 'Year', dataType: 'int64', sourceColumn: 'Year' }], partitions: [{ source: { type: 'entity', entityName: 'Date' } }] },
      ],
      relationships: [{ name: 'r1', fromTable: 'Sales', fromColumn: 'OrderDate', toTable: 'Date', toColumn: 'Date' }],
    },
  };
  for (const dialect of ['duckdb', 'tsql']) {
    const c = createCompiler(tmslToModel(bim), { dialect });
    const { sql } = c.compile(dax);
    // One shared CTE computes MIN(COALESCE(Date, ...)) per CustKey for both New and Returning.
    assert.equal((sql.match(/\bMIN\(COALESCE\(/g) ?? []).length, 1, `${dialect}:\n${sql}`);
  }
});

test('multi-table LEFT JOIN chains feeding an enclosing INNER JOIN stay inside GROUP BY (no Store re-scan)', () => {
  for (const id of ['relationships-summarize-cluster-date-visible', 'relationships-summarize-cluster-target-rows']) {
    const q = query(id, 'edges');
    for (const dialect of ['tsql', null]) {
      const sql = compileAs('edges', q.dax, dialect);
      assert.equal(reads(sql, 'Store'), 3, `${dialect ?? 'duckdb'} ${id} scanned Store ${reads(sql, 'Store')} times`);
    }
  }
});

test('all 50 SQLBI Contoso DAX Patterns queries compile to valid Fabric T-SQL with nothing Fabric lacks', () => {
  const bim = JSON.parse(readFileSync('conformance/tools/sqlbi/model.bim', 'utf8'));
  const c = createCompiler(tmslToModel(bim), { dialect: 'tsql' });
  assert.equal(SQLBI_QUERIES.length, 50);
  for (const q of SQLBI_QUERIES) {
    const { sql } = c.compile(q.dax);
    const clean = code(sql);
    for (const [re, what] of LACKS) assert.doesNotMatch(clean, re, `${q.id} writes ${what}:\n${sql}`);
  }
});


