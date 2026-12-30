// Regressions from the independent audit (DuckDB): each asserts the intended behavior.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { DuckDBInstance } from '@duckdb/node-api';
import { createCompiler, Model } from '../src/index.js';

const db = await DuckDBInstance.create(':memory:');
const con = await db.connect();
after(() => { con.closeSync(); db.closeSync(); });
await con.run(`
  CREATE TABLE N(k BIGINT); INSERT INTO N VALUES (9007199254740992),(9007199254740992),(9007199254740993);
  CREATE TABLE T(k BIGINT, flag BOOLEAN, y BIGINT);
  INSERT INTO T VALUES (1,TRUE,99),(2,FALSE,99),(3,NULL,99);
  CREATE TABLE DimDate AS SELECT CAST(d AS DATE) AS d FROM
    generate_series(DATE '2022-01-01', DATE '2024-12-31', INTERVAL 1 DAY) days(d)
`);
const c = createCompiler({ tables: [
  { name: 'T', columns: [{ name: 'k', type: 'int' }, { name: 'flag', type: 'bool' }, { name: 'y', type: 'int' }] },
  { name: 'DimDate', columns: [{ name: 'd', type: 'datetime', key: true }] },
  { name: 'N', columns: [{ name: 'k', type: 'int' }] },
] });
const run = async q => (await con.runAndReadAll(c.compile(q).sql)).getRows();
const row = e => `EVALUATE ROW("n",${e})`;

test('a calendar day filter replaces tagged periods, not unrelated filters', async () => {
  await con.run(`CREATE TABLE Dates AS SELECT d AS Stamp, year(d) AS Yr, 20241 AS Qtr,
    year(d)*100+month(d) AS Mo, IF(day(d)=31,0,1) AS Flag FROM
    (VALUES (TIMESTAMP '2024-01-31'), ('2024-02-01'), ('2024-02-29'), ('2024-03-01')) t(d)`);
  const columns = ['Stamp', 'Yr', 'Qtr', 'Mo', 'Flag'].map(name => ({ name, type: name === 'Stamp' ? 'datetime' : 'int' }));
  const groups = Object.entries({ date: 'Stamp', year: 'Yr', quarter: 'Qtr', month: 'Mo' }).map(([unit, primary]) => ({ unit, primary }));
  const q = `EVALUATE CALCULATETABLE(ROW(
    "y",TOTALYTD(COUNTROWS(Dates),Dates[Stamp]),
    "q",TOTALQTD(COUNTROWS(Dates),Dates[Stamp]),
    "m",TOTALMTD(COUNTROWS(Dates),Dates[Stamp]),
    "dates",CALCULATE(COUNTROWS(Dates),DATESYTD(Dates[Stamp])),
    "keep",CALCULATE(COUNTROWS(Dates),KEEPFILTERS(DATESYTD(Dates[Stamp]))),
    "flag",CALCULATE(TOTALYTD(COUNTROWS(Dates),Dates[Stamp]),Dates[Flag]=1),
    "iter",SUMX(ALL(Dates[Stamp]),CALCULATE(COUNTROWS(Dates)))),Dates[Mo]=202402)`;
  for (const semantics of ['import', 'directlake']) {
    for (const tagged of [true, false]) {
      const calendars = tagged ? [{ name: 'Periods', groups }] : [];
      const dax = createCompiler({ tables: [{ name: 'Dates', columns, calendars }] }, { semantics });
      const r = await con.runAndReadAll(dax.compile(q).sql);
      assert.deepEqual(r.getRows(), [tagged ? [3n, 3n, 2n, 3n, 2n, 2n, 4n] : [2n, 2n, 2n, 2n, 2n, 2n, 2n]]);
      const rank = filter => `CALCULATE(RANKX(ALL(Dates[Stamp]),CALCULATE(SUM(Dates[Yr])),,ASC,DENSE),${filter})`;
      const ranks = `EVALUATE ROW("month",${rank('Dates[Mo]=202402')},"flag",${rank('Dates[Flag]=1')})`;
      assert.deepEqual((await con.runAndReadAll(dax.compile(ranks).sql)).getRows(), [[tagged ? 2n : 3n, 3n]]);
    }
    const keyed = columns.map(c => ({ ...c, key: c.name === 'Stamp' }));
    const dax = createCompiler({ tables: [{ name: 'Dates', dataCategory: 'Time', columns: keyed }] }, { semantics });
    const ranks = `EVALUATE CALCULATETABLE(ROW(
      "rank",RANKX(ALL(Dates[Stamp]),CALCULATE(SUM(Dates[Yr])),,ASC,DENSE),
      "full",RANKX(ALL(Dates[Stamp]),CALCULATE(SUM(Dates[Yr])),SUM(Dates[Yr]),ASC,DENSE)),Dates[Flag]=1)`;
    assert.deepEqual((await con.runAndReadAll(dax.compile(ranks).sql)).getRows(), [[2n, 2n]]);
  }
});

test('DATESYTD starts on the first day of the fiscal year, for every year-end month', async () => {
  const counts = [];
  for (let month = 1; month <= 12; month++) {
    const last = new Date(Date.UTC(2023, month, 0)).getUTCDate();
    const asOf = new Date(Date.UTC(2023, month, 2)).toISOString().slice(0, 10);
    const [[n]] = await run(row(`CALCULATE(COUNTROWS(DATESYTD(DimDate[d],"${month}/${last}")),DimDate[d]=dt"${asOf}")`));
    counts.push(n);
  }
  assert.deepEqual(counts, Array(12).fill(2n));
});

test('DATE gives the same century for a constant and a row-derived year', async () => {
  assert.deepEqual(await run('EVALUATE ROW("a",YEAR(DATE(99,1,1)),"b",YEAR(DATE(MAX(T[y]),1,1)),"c",YEAR(DATE(MAX(T[y])+1,1,1)))'), [[1999n, 1999n, 100n]]);
});

test('constant dates use 300 ticks per second, including elapsed time across midnight', async () => {
  const q = `EVALUATE VAR d = DATE(2024,1,1) RETURN ROW(
    "eq", d + 0.000001 == d + 26/25920000,
    "below", d + 0.49/25920000 == d, "above", d + 0.51/25920000 == d,
    "positive", (d + 0.000001 - d)*86400, "negative", (d - 0.000001 - d)*86400,
    "blank", d + BLANK() == d)`;
  for (const { sql } of [c.compile(q), c.planSql(q, { optimize: true })]) {
    const [[eq, below, above, positive, negative, blank]] = (await con.runAndReadAll(sql)).getRows();
    assert.deepEqual([eq, below, above, blank], [true, true, false, true]);
    assert.ok(Math.abs(positive - 26/300) < 1e-10 && Math.abs(negative + 26/300) < 1e-10);
  }
  assert.deepEqual(await run(`EVALUATE SELECTCOLUMNS({0.000001}, "eq",
    DATE(2024,1,1) + [Value] == DATE(2024,1,1) + 26/25920000)`), [[false]]);
  assert.deepEqual(await run(`EVALUATE VAR d = DATE(2024,1,1) + 1 RETURN ROW(
    "next", d + 0.000001 == DATE(2024,1,2) + 26/25920000,
    "eq", d + 0.49/25920000 = d, "ne", d + 0.49/25920000 <> d,
    "above", d + 0.51/25920000 <> d)`), [[true, true, false, true]]);
  assert.deepEqual(await run(row('DATE(2024,1,1) + (4294967296 * 4294967296) / 86400 == DATE(2024,1,1)')), [[true]]);
});

test('text ordering uses the model culture for literals as well as columns', async () => {
  await con.run(`CREATE TABLE Words AS SELECT '\u00e4' AS word`);
  for (const [culture, beforeZ] of [['en-US', true], ['sv-SE', false]]) {
    const compiler = createCompiler({ culture, tables: [{ name: 'Words', columns: [{ name: 'word', type: 'string' }] }] });
    const { sql } = compiler.compile(`EVALUATE SELECTCOLUMNS(Words, "literal", "\u00e4" < "z", "column", Words[word] < "z")`);
    assert.deepEqual((await con.runAndReadAll(sql)).getRows(), [[beforeZ, beforeZ]], culture);
  }
});

test('MINA and MAXA of a logical column are numbers; ISNUMBER of a date is true', async () => {
  assert.deepEqual(await run('EVALUATE ROW("lo",MINA(T[flag]) & "","hi",MAXA(T[flag]) & "")'), [['0', '1']]);
  assert.deepEqual(await run('EVALUATE ROW("n",COUNTROWS(FILTER(DimDate,NOT(ISNUMBER(DimDate[d]))))+0)'), [[0n]]);
});

test('fixed-arity calls reject extra arguments', () => {
  for (const e of ['IF(TRUE(),1,2,3)', 'ISBLANK(1,2)']) assert.throws(() => c.compile(row(e)), { code: 'SEMANTIC' });
});

test('a failed calculated-column bind does not become a cycle on retry', () => {
  const x = createCompiler({ tables: [{ name: 'T', columns: [{ name: 'X', type: 'int' }, { name: 'Y', type: 'int', dax: '[Nonexistent]' }] }] });
  for (let i = 0; i < 2; i++) assert.throws(() => x.compile('EVALUATE VALUES(T[Y])'), e => e.code === 'SEMANTIC' && e.message.includes('Nonexistent'));
});

test('an invalid model is refused with a classified error', () => {
  for (const m of [{ tables: [{}] }, { tables: [null] }, { tables: [], relationships: [{}] }])
    assert.throws(() => createCompiler(m), e => e.name === 'DaxError' && ['SEMANTIC', 'INPUT'].includes(e.code));
});

test('model names cannot silently replace an existing table, column or measure', () => {
  for (const tables of [
    [{ name: 'T' }, { name: 't' }],
    [{ name: 'T', columns: [{ name: 'K' }, { name: 'k' }] }],
    [{ name: 'T', measures: [{ name: 'Total', dax: '1' }] }, { name: 'U', measures: [{ name: 'total', dax: '2' }] }],
  ]) assert.throws(() => createCompiler({ tables }), e => e.code === 'SEMANTIC' && /already/.test(e.message));
});

test('PARTITIONBY on a related table\'s column is an error', () => {
  const m = {
    tables: [{ name: 'F', columns: [{ name: 'id', type: 'int', key: true }, { name: 'fk', type: 'int' }, { name: 'amount', type: 'int' }] },
      { name: 'D', columns: [{ name: 'id', type: 'int', key: true }] }],
    relationships: [{ name: 'r', from: { table: 'F', column: 'fk' }, to: { table: 'D', column: 'id' } }],
  };
  assert.throws(() => createCompiler(m).compile(row('COUNTROWS(INDEX(1, ALL(F), ORDERBY(F[amount]), PARTITIONBY(D[id])))')), { code: 'SEMANTIC' });
});

test('a whole number past 2^53 stays exact in a strict filter; MOD of it raises', async () => {
  assert.deepEqual(await run(row('CALCULATE(COUNTROWS(N),N[k] == 9007199254740993)')), [[1n]]);
  assert.deepEqual(await run('EVALUATE ROW("m2",MOD(-7,3),"m3",MOD(7,-3))'), [[2n, -2n]]);
  // A quotient past 2^40 (limits-mod-past-2-53: Power BI's MOD(9007199254740993, 2) raises).
  await assert.rejects(run('EVALUATE ROW("m",MOD(MAX(N[k]),2))'), /MOD/);
});

test('QUOTIENT divides as doubles before truncating, even for two whole numbers', async () => {
  assert.deepEqual(await run(`EVALUATE ROW("q",QUOTIENT(MAX(N[k]),1),
    "same",QUOTIENT(9007199254740993,1)==9007199254740993,"third",QUOTIENT(-9007199254740993,3),
    "den",QUOTIENT(9007199254740992,9007199254740993),"neg",QUOTIENT(-7,2),"blank",QUOTIENT(BLANK(),1))`),
    [[9007199254740992n, false, -3002399751580330n, 1n, -3n, null]]);
  assert.deepEqual(await run('EVALUATE SELECTCOLUMNS(N,"q",QUOTIENT(N[k],1))'), Array(3).fill([9007199254740992n]));
  assert.deepEqual(await run(`EVALUATE ROW("odd",QUOTIENT(4503599627370497,1),
    "negative",QUOTIENT(-4503599627370497,1),"even",QUOTIENT(4503599627370498,1),
    "last",QUOTIENT(9223372036854774784,1))`),
    [[4503599627370498n, -4503599627370498n, 4503599627370498n, 9223372036854774784n]]);
  assert.deepEqual(await run(row('QUOTIENT(BLANK(),0)')), [[null]]);
  await assert.rejects(run(row('QUOTIENT(7,0)')), /QUOTIENT/);
  for (const n of ['9223372036854775807', '-9223372036854775807']) {
    const q = `QUOTIENT(${n},1)`;
    await assert.rejects(run(row(q)), /QUOTIENT/);
    assert.deepEqual(await run(`EVALUATE ROW("error",ISERROR(${q}),"fallback",IFERROR(${q},-1))`), [[true, -1n]]);
  }
});

test('a cast after a left join keeps the unmatched row on every plan route', async () => {
  await con.run('CREATE TABLE U(k BIGINT, b BIGINT); INSERT INTO U VALUES (1,1),(1,2),(2,0),(NULL,3)');
  const u = createCompiler({ tables: [{ name: 'U', columns: [{ name: 'k', type: 'int' }, { name: 'b', type: 'int' }] }] });
  const q = `EVALUATE FILTER(GENERATEALL(SELECTCOLUMNS({1,2,99},"x",[Value]),
    VAR v=[x] RETURN SELECTCOLUMNS(FILTER(U,U[k]==v),"y",U[b])), CONVERT(COALESCE([y],0),STRING)="0") ORDER BY [x]`;
  for (const sql of [u.compile(q).sql, u.planSql(q, { optimize: true }).sql, u.planSql(q, { unnest: true }).sql])
    assert.deepEqual((await con.runAndReadAll(sql)).getRows(), [[2n, 0n], [99n, null]]);
});

test('CONVERT reads whole-number text without passing through a double', async () => {
  assert.deepEqual(await run(`EVALUATE ROW("v",CONVERT("9007199254740993",INTEGER),
    "eq",CONVERT("9007199254740993",INTEGER)==9007199254740993,
    "min",CONVERT("-9223372036854775808",INTEGER),"max",CONVERT("9223372036854775807",INTEGER))`),
    [[9007199254740993n, true, -9223372036854775808n, 9223372036854775807n]]);
  assert.deepEqual(await run(`EVALUATE ROW("e",CONVERT("9.007199254740993E15",INTEGER),
    "f",CONVERT("9007199254740993.4",INTEGER),"tie",CONVERT("9007199254740992.5",INTEGER))`),
    [[9007199254740993n, 9007199254740993n, 9007199254740992n]]);
  const q = `EVALUATE SELECTCOLUMNS({"9007199254740992","-9007199254740993"," 9,007,199,254,740,993 ",
    "9223372036854775807","-2.5","1.5",BLANK()},"n",CONVERT([Value],INTEGER)) ORDER BY [n]`;
  assert.deepEqual(await run(q), [[null], [-9007199254740993n], [-2n], [2n], [9007199254740992n], [9007199254740993n], [9223372036854775807n]]);
  assert.deepEqual(await run(`EVALUATE SELECTCOLUMNS({"9007199254740993.4","9007199254740993.5",
    "9.007199254740993e15","90071992547409930e-1","-9007199254740992.5"},"n",CONVERT([Value],INTEGER)) ORDER BY [n]`),
    [[-9007199254740992n], [9007199254740993n], [9007199254740993n], [9007199254740993n], [9007199254740994n]]);
  assert.deepEqual(await run(row('CONVERT(MAXX({"1","9007199254740993"},[Value]),INTEGER)')), [[9007199254740993n]]);
  // PATHITEM already has integer keys; it needs a cast, not a numeric text parser.
  const path = row('PATHITEM("1|9007199254740993",2,INTEGER)');
  assert.doesNotMatch(c.explain(path, { optimize: true }), /regexp_replace/i);
  assert.deepEqual(await run(path), [[9007199254740993n]]);
  const accounting = `EVALUATE SELECTCOLUMNS({"(9007199254740993)","($9,007,199,254,740,993)","(1.5)"},
    "n",CONVERT([Value],INTEGER)) ORDER BY [n]`;
  assert.deepEqual(await run(accounting), [[-9007199254740993n], [-9007199254740993n], [-2n]]);
  assert.doesNotMatch(createCompiler({ tables: [] }, { dialect: 'sparksql' }).compile(accounting).sql, /-\\+1/);
  assert.deepEqual(await run(`EVALUATE SELECTCOLUMNS({"",BLANK(),"+12","0"},"n",IFERROR(CONVERT([Value],INTEGER),123)) ORDER BY [n]`),
    [[null], [0n], [12n], [123n]]);
  assert.deepEqual(await run(`EVALUATE SELECTCOLUMNS({"9223372036854775807.4","9223372036854775807.5",
    "-9223372036854775808.5","-9223372036854775808.6"},"n",IFERROR(CONVERT([Value],INTEGER),123)) ORDER BY [n]`),
    [[-9223372036854775808n], [123n], [123n], [9223372036854775807n]]);
  for (const s of ['9223372036854775808', '-9223372036854775809'])
    await assert.rejects(run(row(`CONVERT("${s}",INTEGER)`)));
});

test('text equal to a constant: whatever the case of an ASCII letter, no other letter taken for one', async () => {
  await con.run("CREATE TABLE Txt(k BIGINT, c VARCHAR); INSERT INTO Txt VALUES (1,'Audio'),(2,'AUDIO'),(3,'audıo'),(4,'Été'),(5,'ÉTÉ'),(6,'été'),(7,''),(8,NULL),(9,'ſale'),(10,'Sale')");
  const t = createCompiler({ tables: [{ name: 'Txt', columns: [{ name: 'k', type: 'int', key: true }, { name: 'c', type: 'string' }] }] });
  for (const [p, want] of [
    ['Txt[c] = "audio"', [1, 2]],
    ['Txt[c] <> "SALE"', [1, 2, 3, 4, 5, 6, 7, 8, 9]],
    ['Txt[c] IN {"audio", "sale"}', [1, 2, 10]],
    ['NOT Txt[c] IN {"audio", "sale"}', [3, 4, 5, 6, 7, 8, 9]],
    ['Txt[c] = "Été"', [4]],
  ]) {
    const { sql } = t.compile(`EVALUATE SELECTCOLUMNS(FILTER(Txt, ${p}), "k", Txt[k]) ORDER BY [k]`);
    assert.deepEqual((await con.runAndReadAll(sql)).getRows().map(r => Number(r[0])), want, `${p}\n${sql}`);
    // A constant of ASCII alone needs no translate().
    if (!/É/.test(p)) assert.doesNotMatch(sql, /translate\(/, sql);
  }
});

test('ALLEXCEPT keeps a calculated column of the current row under context transition', async () => {
  await con.run('CREATE TABLE V(k BIGINT); INSERT INTO V VALUES (1),(2),(3)');
  const v = createCompiler({ tables: [{ name: 'V', columns: [{ name: 'k', type: 'int', key: true }, { name: 'Bucket', type: 'int', dax: 'MOD(V[k],2)' }] }] });
  assert.deepEqual((await con.runAndReadAll(v.compile(row('SUMX(V,CALCULATE(COUNTROWS(V),ALLEXCEPT(V,V[Bucket])))')).sql)).getRows(), [[5n]]);
});

test('context transition of a fact row reaches its dimension row, and through it the sibling fact', async () => {
  await con.run(`CREATE TABLE F(id BIGINT, fk BIGINT); CREATE TABLE G(id BIGINT, fk BIGINT); CREATE TABLE D(id BIGINT);
    INSERT INTO D VALUES(1),(2); INSERT INTO F VALUES (11,1),(12,1),(13,2),(14,99); INSERT INTO G VALUES (21,1),(22,1),(23,2),(24,77),(25,88)`);
  const col = (name, m = {}) => ({ name, type: 'int', ...m });
  const m = createCompiler({ tables: [{ name: 'F', columns: [col('id', { key: true }), col('fk')] }, { name: 'G', columns: [col('id', { key: true }), col('fk')] }, { name: 'D', columns: [col('id', { key: true })] }],
    relationships: [{ name: 'r', from: { table: 'F', column: 'fk' }, to: { table: 'D', column: 'id' } }, { name: 'r2', from: { table: 'G', column: 'fk' }, to: { table: 'D', column: 'id' } }] });
  assert.deepEqual((await con.runAndReadAll(m.compile('EVALUATE ROW("a",SUMX(F,CALCULATE(COUNTROWS(D))),"b",SUMX(F,CALCULATE(COUNTROWS(G))))').sql)).getRows(), [[3n, 7n]]);
});

test('TREATAS as a table holds only values the target column has', async () => {
  assert.deepEqual(await run('EVALUATE ROW("f",CALCULATE(COUNTROWS(T),TREATAS({1,999},T[k])),"t",COUNTROWS(TREATAS({1,999},T[k])))'), [[1n, 1n]]);
});

test('a scalar variable read twice grows polynomially, not exponentially', () => {
  const size = n => { let q = 'VAR v0=1 '; for (let i = 1; i <= n; i++) q += `VAR v${i}=v${i - 1}+v${i - 1} `; return c.compile(`EVALUATE ROW("n",${q}RETURN v${n})`).sql.length; };
  assert.ok(size(12) < 5 * size(6), `${size(6)} -> ${size(12)}`);
});

test('a column a query defines is not visible to another compilation made in its callback', () => {
  const model = new Model({ tables: [{ name: 'T', columns: [{ name: 'k', type: 'int' }] }] });
  const other = createCompiler(model);
  let seen = false;
  const a = createCompiler(model, { tableSource() {
    try { other.compile('EVALUATE VALUES(T[OnlyHere])'); seen = true; } catch (e) { if (e.code !== 'SEMANTIC') throw e; }
    return 'T';
  } });
  a.compile('DEFINE COLUMN T[OnlyHere]=T[k]+1 EVALUATE VALUES(T[OnlyHere])');
  assert.equal(seen, false);
  assert.throws(() => other.compile('EVALUATE VALUES(T[OnlyHere])'), { code: 'SEMANTIC' });
});

test('currency addition and subtraction wrap a signed count of ten-thousandths', async () => {
  const q = `EVALUATE VAR a = CURRENCY(922337203685477) VAR u = CURRENCY(0.0001)
    VAR hi = a + CURRENCY(0.5807) VAR lo = hi + u
    RETURN ROW("reported",a+CURRENCY(1)<0,"max",hi>0,"min",lo<0,"under",lo-u==hi,
      "mixed",a+1<0,"double",a+1.0>0,"blank",a+BLANK()==a,"sum",SUMX({1,2},a),
      "product",a*2,"cast",CURRENCY(922337203685478)<0)`;
  for (const { sql } of [c.compile(q), c.planSql(q, { optimize: true })])
    assert.deepEqual((await con.runAndReadAll(sql)).getRows(), [[true, true, true, true, true, true, true, -1.1616, -1.1616, true]]);

  await con.run(`CREATE TABLE Money AS SELECT v::DECIMAL(19,4) AS v FROM
    (VALUES (922337203685477.5807), (0.0001), (NULL)) t(v)`);
  const m = createCompiler({ tables: [{ name: 'Money', columns: [{ name: 'v', type: 'decimal' }] }] }, { castOutput: false });
  const text = async q => (await con.runAndReadAll(`SELECT CAST(x AS VARCHAR) FROM (${m.compile(q).sql})`)).getRows();
  assert.deepEqual(await text('EVALUATE ROW("x",SUM(Money[v]))'), [['-922337203685477.5808']]);
  assert.deepEqual(await text('EVALUATE SELECTCOLUMNS(Money,"x",Money[v]+CURRENCY(0.0001)) ORDER BY [x]'),
    [['-922337203685477.5808'], ['0.0001'], ['0.0002']]);
  assert.deepEqual(await text(`EVALUATE VAR t=VALUES(Money[v])
    RETURN ADDCOLUMNS(t,"x",VAR cur=[v] RETURN SUMX(FILTER(t,[v]>=cur),[v])) ORDER BY [v] DESC`),
    [['922337203685477.5807'], ['-922337203685477.5808'], ['-922337203685477.5808']]);
  const product = 'EVALUATE ROW("x",MIN(Money[v])*1000000000000000)';
  assert.deepEqual(await text(product), [['100000000000.0000']]);
  // The SQL reader uses the lambda arguments, but a Substrait consumer runs its body.
  const { lambda } = m.substrait(product).plan.namedLambdas.find(l => l.name === 'mul/2:decimal');
  const d = lambda.body.scalarFunction.arguments[1].value.cast.type.decimal;
  assert.ok(d.precision - d.scale >= 19);
  assert.deepEqual(await run(row('ISERROR(CURRENCY(90000000000000)*20)')), [[false]]);
  // Every engine wraps, none raises.
  for (const dialect of ['tsql', 'polars', 'sparksql'])
    for (const e of ['CURRENCY(90000000000000)*20', 'CURRENCY(922337203685477)+1', '-CURRENCY(5)', 'SUMX({1,2,3},CURRENCY(400000000000000))']) {
      const { sql } = createCompiler({ tables: [] }, { dialect }).compile(row(e));
      assert.match(sql, /% 1844674407370955\.1616/, `${dialect} ${e}`);
      assert.doesNotMatch(sql, /too large or too small/, `${dialect} ${e}`);
    }
});

// (As doubles 1279911 ten-thousandths can add up to 1279910.99…, cut to 127.991:
// aac blind20261207x47760853195-0031 on Fabric.)
test('a product rounded to a fixed decimal is summed as a decimal, not a double', () => {
  const tables = [{ name: 'T', columns: [{ name: 'Money', type: 'decimal' }, { name: 'Rate', type: 'double' }] }];
  for (const dialect of ['tsql', 'sparksql', 'polars']) {
    const { sql } = createCompiler({ tables }, { dialect }).compile('EVALUATE ROW("v",SUMX(T,T[Money]*T[Rate])/12)');
    assert.match(sql, /ELSE (TRY_)?CAST\([^;]*?10000[^;]*? AS DECIMAL\(19,4\)\) END\)/, `${dialect}: ${sql}`);
  }
});

test('currency division rounds a double count of ten-thousandths, not a double amount', async () => {
  await con.run('CREATE TABLE M(money DECIMAL(19,4)); INSERT INTO M VALUES (9000000000000.0001)');
  const m = createCompiler({ tables: [{ name: 'M', columns: [{ name: 'money', type: 'decimal' }] }] }, { castOutput: false });
  const sql = m.compile('EVALUATE ROW("n",CONVERT((DIVIDE(MAX(M[money]),1)-9000000000000)*10000,INTEGER))').sql;
  assert.deepEqual((await con.runAndReadAll(sql)).getRows(), [[0n]]);
  const q = `EVALUATE VAR a = CURRENCY(900719925474099) + CURRENCY(0.1234)
    RETURN ROW("half",a/2,"neg",DIVIDE(a,-2),"real",a/1.1,"small",CURRENCY(1.0001)/2,"ratio",CURRENCY(1)/CURRENCY(3))`;
  for (const { sql } of [m.compile(q), m.planSql(q, { optimize: true })]) {
    const r = await con.runAndReadAll(sql);
    assert.deepEqual(r.getRows()[0].map(String), ['450359962737049.5488', '-450359962737049.5488', '818836295885544.5504', '0.5001', String(1 / 3)]);
  }
  assert.deepEqual(await run(`EVALUATE VAR a = CURRENCY(900719925474099) + CURRENCY(0.1234)
    RETURN ROW("ticks",(a/2-CURRENCY(450359962737049))*10000)`), [[5488]]);
  await con.run(`INSERT INTO M VALUES (450359962737.0497), (900719925474.0991), (900719925474.0993), (-0.0001), (NULL)`);
  const cols = m.compile('EVALUATE SELECTCOLUMNS(M,"v",M[money]/1,"x",DIVIDE(M[money],2)) ORDER BY [v]').sql;
  assert.deepEqual((await con.runAndReadAll(cols)).getRows().map(r => r.map(String)), [
    ['null', 'null'], ['-0.0001', '-0.0001'], ['450359962737.0498', '225179981368.5249'],
    ['900719925474.0992', '450359962737.0496'], ['900719925474.0992', '450359962737.0496'],
    ['9000000000000.0000', '4500000000000.0000'],
  ]);
  const sums = m.compile('EVALUATE ROW("a",SUMX(M,M[money]/2),"b",SUMX(M,DIVIDE(M[money],2)))').sql;
  assert.deepEqual((await con.runAndReadAll(sums)).getRows()[0].map(String), ['5625899906842.6240', '5625899906842.6240']);
});

test('currency division evaluates only the selected IF and SWITCH branches', async () => {
  const query = expr => `EVALUATE SELECTCOLUMNS({"2","bad"},"v",${expr}) ORDER BY [v]`;
  const div = 'DIVIDE(CURRENCY(1),VALUE([Value]))';
  assert.deepEqual(await run(query(`IF([Value]="2",${div},0)`)), [[0], [0.5]]);
  assert.deepEqual(await run(query('SWITCH([Value],"2",CURRENCY(1)/VALUE([Value]),0)')), [[0], [0.5]]);
  assert.deepEqual(await run(query(`SWITCH(TRUE(),[Value]="bad",0,TRUE(),${div},1)`)), [[0], [0.5]]);
  await assert.rejects(run(query(`IF([Value]="bad",${div},0)`)), /Cannot convert/);
  const nested = n => `EVALUATE SELECTCOLUMNS({1,2},"v",IF([Value]=1,CURRENCY(1)${'/IF([Value]=1,2,0)'.repeat(n)},0)) ORDER BY [v]`;
  assert.ok(c.compile(nested(4)).sql.length < 3 * c.compile(nested(2)).sql.length);
  assert.deepEqual(await run(nested(4)), [[0], [0.0625]]);
  // A later test, too, is computed only on the rows the earlier ones left.
  assert.deepEqual(await run(query(`SWITCH(TRUE(),[Value]="bad",0,${div}>5,1,${div})`)), [[0], [0.5]]);
  assert.deepEqual(await run(query(`SWITCH(TRUE(),[Value]="bad",0,${div}>5,1,${div}>0.1,2,3)`)), [[0n], [2n]]);
});

test('a value read again in a branch is written once', async () => {
  const query = e => `EVALUATE SELECTCOLUMNS({1,2},"v",${e}) ORDER BY [v]`;
  // Read in the test, then in the branches: MAX(a, b) names each side three times.
  const max = n => (n ? `MAX(DIVIDE(CURRENCY(6),${max(n - 1)}),[Value])` : '[Value]');
  assert.deepEqual(await run(query(`IF([Value]>0,${max(3)},0)`)), [[3], [6]]);
  // A value made of one bound for the first branch's rows alone (d, blank on the others) is not the
  // second branch's (edges fuzz3-0119).
  assert.deepEqual(await run(query('VAR d=DIVIDE(CURRENCY(6),[Value]) VAR e=d+1 RETURN IF([Value]=1,d+d*0+e,e)')), [[4], [13]]);
  // Read in branches beside each other: FIXED writes its number for each count of decimals.
  const fixed = query('FIXED([Value]*1.5,[Value],TRUE())');
  for (const dialect of ['duckdb', 'tsql', 'polars', 'sparksql']) {
    const size = q => createCompiler({ tables: [] }, { dialect }).compile(q).sql.length;
    assert.ok(size(query(`IF([Value]>0,${max(4)},0)`)) < 6 * size(query(`IF([Value]>0,${max(2)},0)`)), dialect);
    const { sql } = createCompiler({ tables: [] }, { dialect }).compile(fixed);
    assert.ok(sql.split(/\* 1\.5/i).length - 1 <= 2, dialect);
  }
});

test('the floating-point row of a mixed quotient does not evaluate the currency error', async () => {
  const q = d => `EVALUATE SELECTCOLUMNS({1,2},"v",
    MAX(CURRENCY(1),IF([Value]=1,BLANK(),1.5))/IF([Value]=1,2,${d})) ORDER BY [v]`;
  for (const d of ['0', 'BLANK()']) assert.deepEqual(await run(q(d)), [[0.5], [Infinity]]);
});

test('nested mixed quotients share the value both kinds divide', async () => {
  for (const d of ['2', '2.0']) {
    const expr = n => n ? `DIVIDE(${expr(n - 1)},${d})` : 'MAX(CURRENCY(1),IF([Value]=1,BLANK(),1.5))';
    const q = n => `EVALUATE SELECTCOLUMNS({1,2},"v",${expr(n)}) ORDER BY [v]`;
    assert.ok(c.compile(q(4)).sql.length < 3 * c.compile(q(2)).sql.length);
    assert.deepEqual(await run(q(4)), [[0.0625], [0.09375]]);
  }
});

test('a currency quotient handles blanks, zero, overflow and DIVIDE alternatives', async () => {
  assert.deepEqual(await run(`EVALUATE ROW("a",DIVIDE(CURRENCY(1),0),"b",DIVIDE(CURRENCY(1),0,1.23456),
    "c",CURRENCY(BLANK())/0,"d",CURRENCY(1)/CURRENCY(0),"e",IFERROR(CURRENCY(1)/0,4))`), [[null, 1.2346, null, Infinity, 4]]);
  for (const d of ['0', 'BLANK()', '0.0']) await assert.rejects(run(row(`CURRENCY(1)/${d}`)), /division by zero/);
  await assert.rejects(run(row('CURRENCY(922337203685477)/0.5')), /too large or too small/);
  for (const alt of ['950000000000000.5', '-950000000000000.5']) {
    await assert.rejects(run(row(`DIVIDE(CURRENCY(1),0,${alt})`)), /too large or too small/);
    assert.deepEqual(await run(row(`DIVIDE(CURRENCY(1),2,${alt})`)), [[0.5]]);
    assert.deepEqual(await run(row(`DIVIDE(CURRENCY(BLANK()),0,${alt})`)), [[null]]);
  }
  const exact = createCompiler({ tables: [] }, { castOutput: false });
  const sql = exact.compile(row('DIVIDE(CURRENCY(1),0,950000000000000)')).sql;
  assert.equal(String((await con.runAndReadAll(sql)).getRows()[0][0]), '-894674407370955.1616');
});

test('an iterator over KEEPFILTERS keeps the tuple restriction of the filters on its columns', async () => {
  await con.run(`CREATE TABLE KD(id BIGINT,m BIGINT,y BIGINT); INSERT INTO KD VALUES (1,1,1),(2,2,1),(3,1,2),(4,2,2),(5,3,2);
    CREATE TABLE KF(fk BIGINT, amount BIGINT); INSERT INTO KF VALUES (1,1),(2,10),(3,100),(4,1000),(5,10000),(NULL,100000)`);
  const col = (name, m = {}) => ({ name, type: 'int', ...m });
  const k = createCompiler({ tables: [{ name: 'KF', columns: [col('fk'), col('amount')] }, { name: 'KD', columns: [col('id', { key: true }), col('m'), col('y')] }],
    relationships: [{ name: 'r', from: { table: 'KF', column: 'fk' }, to: { table: 'KD', column: 'id' } }] });
  const q = f => `EVALUATE ROW("a",CALCULATE(SUMX(${f}(VALUES(KD[m])), CALCULATE(SUM(KF[amount]))), TREATAS({(1,1),(2,2)}, KD[m], KD[y])))`;
  assert.deepEqual((await con.runAndReadAll(k.compile(q('KEEPFILTERS')).sql)).getRows(), [[1001n]]);
  assert.deepEqual((await con.runAndReadAll(k.compile(q('')).sql)).getRows(), [[1111n]]);
});

test('T-SQL: a text that says COALESCE((SELECT ..)) is left as written', () => {
  const t = createCompiler({ tables: [] }, { dialect: 'tsql' });
  assert.match(t.compile('EVALUATE ROW("Label","COALESCE((SELECT 1), 0)")').sql, /'COALESCE\(\(SELECT 1\), 0\)'/);
});

test('a series whose bounds read the row unnests: each row its own range, on every plan route', async () => {
  const q = 'EVALUATE GENERATE(SELECTCOLUMNS({1,3},"x",[Value]),GENERATESERIES(1,[x])) ORDER BY [x],[Value]';
  const want = [[1n, 1n], [3n, 1n], [3n, 2n], [3n, 3n]];
  for (const o of [{ optimize: true }, { unnest: true }]) assert.deepEqual((await con.runAndReadAll(c.planSql(q, o).sql)).getRows(), want);
  assert.doesNotThrow(() => createCompiler({ tables: [] }, { dialect: 'tsql' }).compile(q));
});

test('NONVISUAL on a column the query does not group by is Power BI\'s error', () => {
  const m = createCompiler({ tables: [{ name: 'T', columns: [{ name: 'a', type: 'int' }, { name: 'b', type: 'int' }] }] });
  assert.throws(() => m.compile('EVALUATE SUMMARIZECOLUMNS(T[a], NONVISUAL(TREATAS({(1,2)}, T[a], T[b])), "n", COUNTROWS(T))'), { code: 'SEMANTIC' });
});

test('ISONORAFTER reads its arguments in threes, a blank just before 0', async () => {
  // (Power BI's answers: edges audit-isonorafter-blank, -no-order.)
  assert.deepEqual(await run('EVALUATE ROW("a",ISONORAFTER(1,1,ASC,2,1),"b",ISONORAFTER(1,1,ASC,1,2,DESC),"c",ISONORAFTER(BLANK(),0,ASC),"d",ISONORAFTER(0,BLANK(),ASC),"e",ISONORAFTER(BLANK(),BLANK(),ASC),"f",ISONORAFTER(0,BLANK(),DESC))'), [[true, true, false, true, true, false]]);
  for (const bad of ['ISONORAFTER(1)', 'ISONORAFTER(1,2,3,4)', 'ISONORAFTER(1,2,T[a],4)', 'ISONORAFTER(1,ASC,3)']) assert.throws(() => c.compile(row(bad)), { code: 'SEMANTIC' });
});

test('ISAFTER reads its arguments in threes too, its order a name, a number or TRUE/FALSE', async () => {
  // (Power BI's answers: edges audit-isafter-*, audit-isonorafter-order-*.)
  assert.deepEqual(await run('EVALUATE ROW("a",ISAFTER(2,1,1),"b",ISAFTER(2,1,0),"c",ISAFTER(1,2,FALSE()),"d",ISAFTER(1,1,TRUE,2,3,DESC),"e",ISAFTER(2,1))'), [[true, false, true, true, true]]);
  assert.throws(() => c.compile(row('ISAFTER(1,2,3,4)')), { code: 'SEMANTIC' });
});

test('a text is the condition it reads as', async () => {
  // (Power BI's answers: edges audit-text-condition-*.)
  assert.deepEqual(await run('EVALUATE ROW("a",NOT (0 & ""),"b",NOT (2 & ""),"c",NOT ("tr" & "ue"),"d",NOT ("" & ""),"e",NOT "0","f",IF(1 & "","yes","no"),"g",(0 & "") || FALSE())'), [[true, false, false, true, true, 'yes', false]]);
  assert.deepEqual(await run('EVALUATE FILTER({ 0, 1, 2 }, [Value] & "")'), [[1n], [2n]]);
  await assert.rejects(run('EVALUATE ROW("x", NOT ("ab" & "c"))'), /Cannot convert value of type Text to type True.False/);
});

test('a comparison of a comparison reads left to right', async () => {
  // (Power BI's answers: edges audit-comparison-chained-*.)
  assert.deepEqual(await run('EVALUATE ROW("a",1 = 1 = TRUE(),"b",1 < 2 = TRUE(),"c",1 IN { 1 } = TRUE(),"d",2 > 1 = FALSE())'), [[true, true, true, false]]);
});

test('a relationship written from its one side is the same relationship', () => {
  const tables = [
    { name: 'D', columns: [{ name: 'k', type: 'int', key: true }, { name: 'g', type: 'string' }] },
    { name: 'F', columns: [{ name: 'k', type: 'int' }, { name: 'v', type: 'int' }] },
  ];
  const sql = rel => createCompiler({ tables, relationships: [rel] }).compile('EVALUATE SUMMARIZECOLUMNS(D[g],"v",SUM(F[v]),"n",CALCULATE(COUNTROWS(D),F[v]>1))').sql;
  assert.equal(sql({ from: { table: 'D', column: 'k' }, to: { table: 'F', column: 'k' }, fromCardinality: 'one', toCardinality: 'many' }),
    sql({ from: { table: 'F', column: 'k' }, to: { table: 'D', column: 'k' } }));
});

test('agree-daily regressions: rollup shared CROSS JOIN merge, exact pass through identity projects & ROUND, DIVIDE(BLANK, error), window unbound rowRefs', async () => {
  const { readFileSync } = await import('node:fs');
  const { tmslToModel } = await import('../formats/tmsl.js');
  const { checkPlan } = await import('../src/check.js');

  // 1. rollup fuseSiblingJoins: sibling 0-key CROSS JOIN aggregates picking different columns of a shared CTE.
  const contoso = tmslToModel(JSON.parse(readFileSync(new URL('../conformance/models/contoso/model.bim', import.meta.url), 'utf8')));
  const cc = createCompiler(contoso, { roles: ['RedOnly'] });
  const q1 = `EVALUATE SUMMARIZECOLUMNS('Date'[Year], 'Date'[Quarter], "m0", CALCULATE(VAR v = [Red Sales Kept] RETURN v * 2 + [Quantity], DATESBETWEEN('Date'[Date], DATE(2023, 3, 22), DATE(2023, 11, 8))))`;
  for (const o of [{ unnest: true }, { optimize: true }]) checkPlan(cc.plan(q1, o), 'agree-1');

  // 2 & 3. exact.js: preserves aggregate producers across identity pass-through projections and marks float sums inside ROUND as exact.
  const patterns = tmslToModel(JSON.parse(readFileSync(new URL('../conformance/models/patterns/model.bim', import.meta.url), 'utf8')));
  const cp = createCompiler(patterns);
  const q2 = `EVALUATE SUMMARIZECOLUMNS(FILTER(ALL('Customer'[Country]), 'Customer'[Country] <> "United States"), "m1", CALCULATE(ROUND(SUM('Sales'[Net Price]), 1), FILTER(ALL('Product'[Color]), 'Product'[Color] <> "Yellow"), PARALLELPERIOD('Date'[Date], -1, YEAR)))`;
  for (const o of [{ unnest: true }, { optimize: true }]) assert.match(cp.planSql(q2, o).sql, /DECIMAL\(38,\s*15\)/i);

  const edges = tmslToModel(JSON.parse(readFileSync(new URL('../conformance/models/edges/model.bim', import.meta.url), 'utf8')));
  const ce = createCompiler(edges);
  const q3 = `EVALUATE SUMMARIZECOLUMNS('Date'[Month], 'Date'[Quarter], 'StoreProfile'[Format], "m0", CALCULATE(ABS(AVERAGE('Sales'[Unit Price])), ALLSELECTED('Product'[Brand])), "m1", MAX(IF(HASONEVALUE('Date'[Quarter]), [Sales YoY %]), [Sales YTD]))`;
  assert.match(ce.compile(q3).sql, /DECIMAL\(38,\s*15\)/i);

  // 4. standard.js DIVIDE: blank numerator short-circuits without evaluating error-raising divisor across chunk orders.
  await con.run(`CREATE TABLE DivErr(k BIGINT, b BOOLEAN, txt VARCHAR); INSERT INTO DivErr VALUES (1, TRUE, NULL), (2, FALSE, 'High');`);
  const cd = createCompiler({ tables: [{ name: 'DivErr', columns: [
    { name: 'k', type: 'int', key: true }, { name: 'b', type: 'bool' }, { name: 'txt', type: 'string' },
  ] }] });
  const q4 = `EVALUATE ADDCOLUMNS(DivErr, "r", DIVIDE(IF(DivErr[b], 10), MAX(1, DivErr[txt]))) ORDER BY DivErr[k]`;
  for (const o of [{ unnest: true }, { optimize: true }]) {
    assert.deepEqual((await con.runAndReadAll(cd.planSql(q4, o).sql)).getRows(), [[1n, true, null, 10], [2n, false, 'High', null]]);
  }

  // 5. lower.js walkFiltering & ir.js rowRefs: walk window.unbound.table so Fusion sees outer row refs inside OFFSET filters.
  const q5 = `EVALUATE SUMMARIZECOLUMNS('Time Intelligence'[Time Intelligence], 'Date'[Year], "m0", CALCULATE([Visual Prev Month Sales], PARALLELPERIOD('Date'[Date], -1, QUARTER)))`;
  for (const o of [{ unnest: true }, { optimize: true }]) checkPlan(cp.plan(q5, o), 'agree-5');
});
