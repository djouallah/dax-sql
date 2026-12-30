// The query plan's structure (src/check.js) and its Substrait round trip, on the contoso fixture:
//   - every query's plan, as lowered and after each pipeline (unnested, optimized),
//     is a well-formed plan, with no DAX operator left once the passes ran;
//   - the check finds a plan that is not (a column read that no input has, a relation's columns
//     not its operator's, a union's or a definition's columns that are not its branches');
//   - each plan comes back from Substrait as it went (conformance/tools/substrait-roundtrip.mjs,
//     which CI runs over the whole suite).
// CI also runs the suite with DAXSQL_CHECK set (conformance.yml), every pass's plan checked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import * as P from '../src/plan.js';
import { toSubstrait } from '../src/substrait.js';
import { createCompiler } from '../src/index.js';
import { tmslToModel } from '../formats/tmsl.js';
import { checkPlan } from '../src/check.js';
import { readSubstrait } from '../src/substrait-read.js';
import { roundTrip, MODES } from '../conformance/tools/substrait-roundtrip.mjs';
import { bim } from './fixtures/contoso.js';

const c = createCompiler(tmslToModel(bim));

test('currency division scales the decimal before converting the tick count to a double', () => {
  const tables = [{ name: 'T', columns: [{ name: 'Money', type: 'decimal' }] }];
  const q = 'EVALUATE SELECTCOLUMNS(T,"v",T[Money]/2,"d",DIVIDE(T[Money],2))';
  const compiler = createCompiler({ tables });
  const { plan } = compiler.substrait(q);
  const scale = plan.namedLambdas.find(l => l.name.startsWith('mul/') && l.lambda.parameters.types[0].decimal);
  const product = scale.lambda.body.scalarFunction;
  assert.ok(product.outputType.decimal?.precision - product.outputType.decimal?.scale >= 19);
  assert.ok(product.arguments.every(a => !a.value.cast?.type.fp64));
  for (const mode of Object.keys(MODES)) assert.equal(roundTrip(compiler, q, mode), null);
  for (const dialect of ['polars', 'sparksql']) {
    const { sql } = createCompiler({ tables }, { dialect }).compile(q);
    assert.match(sql, /_c\d+ \* 10000/);
  }
});

test('pass validation does not change the SQL rendered by any dialect', () => {
  const script = `
    import { createCompiler } from './src/index.js';
    import { tmslToModel } from './formats/tmsl.js';
    import { bim } from './test/fixtures/contoso.js';
    for (const dialect of ['duckdb', 'tsql', 'polars', 'sparksql']) {
      const c = createCompiler(tmslToModel(bim), { dialect });
      console.log(c.compile('EVALUATE TOPN(2, SUMMARIZECOLUMNS(Product[Color], "s", [Sales Amount]), [s], DESC) ORDER BY [s] DESC').sql);
      console.log(c.compile('SELECT Color FROM model GROUP BY Color LIMIT 1 OFFSET 1').sql);
    }`;
  const run = check => execFileSync(process.execPath, ['--input-type=module', '-e', script], {
    cwd: new URL('../', import.meta.url), env: { ...process.env, DAXSQL_CHECK: check }, encoding: 'utf8',
  });
  assert.equal(run(''), run('1'));
});

test('Substrait preserves distinct microsecond keys on both sides of the epoch', () => {
  const keys = ['1969-12-31 23:59:59.999999', '2024-01-15 12:00:00.123456', '2024-01-15 12:00:00.123457'];
  const items = keys.map((v, i) => ({ name: `k${i}`, expr: { k: 'lit', v, t: 'datetime', nn: true } }));
  const { plan } = toSubstrait(P.output(P.oneRow(), items, []));
  assert.deepEqual(readSubstrait(plan, c.model).items.map(i => i.expr.v), keys);
});

test('window readback folds only the numeric blank ordering pair', () => {
  const src = P.oneRow(), expr = P.ref(src.cols[0]);
  const w = P.window(src, [], [{ name: 'r', fn: 'rank', order: [{ expr, t: 'int', mode: 'term', desc: false }] }]);
  const { plan } = toSubstrait(P.output(w, [{ name: 'r', expr: P.ref(w.fns[0].col) }], []));
  const order = () => readSubstrait(plan, c.model).src.fns[0].order;
  const sorts = plan.relations.at(-1).root.input.project.input.project.expressions[0].windowFunction.sorts;
  assert.equal(order().length, 1);
  const zero = sorts[0].expr.scalarFunction.arguments[1].value.literal;
  zero.i64 = '99';
  assert.equal(order()[0].expr.a[1].v, 99);
  zero.i64 = '0';
  sorts[1].direction = sorts[0].direction;
  assert.deepEqual(order().map(o => o.desc), [false, false]);
});

test('Substrait fetch reads exact i64 values supplied by a host', () => {
  const { plan, columns } = c.substrait('SELECT Color FROM model GROUP BY Color LIMIT 1 OFFSET 1');
  const fetch = plan.relations.at(-1).root.input.project.input.fetch;
  fetch.countExpr.literal.i64 = '9007199254740993';
  fetch.offsetExpr.literal.i64 = '9007199254740995';
  const { limit } = readSubstrait(plan, c.model, { columns, castOutput: true });
  assert.deepEqual([String(limit.n), String(limit.offset)], ['9007199254740993', '9007199254740995']);
});

test('doubling scan width does not quadruple schema name lookups', () => {
  function reads(n) {
    const columns = Array.from({ length: n }, (_, i) => ({ name: `C${i}`, type: 'int' }));
    const wide = createCompiler({ tables: [{ name: 'Wide', columns }] });
    let count = 0;
    wide.substrait('EVALUATE Wide', {
      tableSchema: () => columns.map(c => ({ get name() { count++; return c.name; }, type: 'i64' })),
    });
    return count;
  }
  const small = reads(128), large = reads(256);
  assert.ok(large <= 3 * small, `128 columns: ${small} reads; 256 columns: ${large} reads`);
});

const QUERIES = [
  'EVALUATE ROW("s", [Sales Amount])',
  'EVALUATE SUMMARIZECOLUMNS(Category[Category], Customer[City], "s", [Sales Amount], "o", [Orders])',
  'EVALUATE SUMMARIZECOLUMNS(ROLLUPADDISSUBTOTAL(Category[Category], "t"), "s", [Sales Amount], "in", ISINSCOPE(Category[Category]))',
  'EVALUATE SUMMARIZECOLUMNS(Product[Color], "share", DIVIDE([Sales Amount], CALCULATE([Sales Amount], ALLSELECTED(Product))))',
  'EVALUATE SUMMARIZECOLUMNS(Product[Name], TREATAS({"Paris"}, Customer[City]), "s", [Sales Amount], "a", CALCULATE([Sales Amount], ALL(Customer)))',
  'EVALUATE ROW("k", CALCULATE([Sales Amount], KEEPFILTERS(Product[Color] = "Red")), "a", CALCULATE([Sales Amount], ALL(Sales)))',
  'EVALUATE ROW("u", CALCULATE([Sales Amount], USERELATIONSHIP(Sales[ShipDate], \'Date\'[Date])))',
  'EVALUATE ROW("m", MAXX(VALUES(Customer[Customer]), [Sales Amount]), "f", COUNTROWS(FILTER(Product, [Sales Amount] > 100)))',
  'EVALUATE ADDCOLUMNS(SUMMARIZE(Sales, Product[Color], Customer[City]), "s", [Sales Amount])',
  'EVALUATE GROUPBY(Sales, Product[Color], "n", SUMX(CURRENTGROUP(), Sales[Qty]))',
  'EVALUATE GENERATE(VALUES(Category[Category]), TOPN(1, VALUES(Product[Name]), [Sales Amount]))',
  'EVALUATE ADDCOLUMNS(VALUES(Product[Name]), "r", RANKX(ALL(Product[Name]), [Sales Amount]))',
  'EVALUATE UNION(EXCEPT(VALUES(Product[Color]), {"Red"}), INTERSECT(VALUES(Customer[City]), {"Paris"}))',
  'EVALUATE ROW("v", SELECTEDVALUE(Product[Color], "many"), "c", CONCATENATEX(VALUES(Customer[City]), Customer[City], ", "))',
  'EVALUATE SELECTCOLUMNS(Product, "v", IF(Product[Price] > 100, Product[Color], Product[Price]))',
  'EVALUATE ADDCOLUMNS(VALUES(Product[Name]), "r", RANK(DENSE, ALL(Product[Name]), ORDERBY([Sales Amount], DESC)))',
  'EVALUATE ROW("f", FORMAT(1234.5, "#,##0.00"), "d", FORMAT(DATE(2024, 1, 5), "yyyy-mm-dd"), "t", "x" & BLANK())',
  'DEFINE FUNCTION F = (v : NUMERIC) => SIN(v) EVALUATE SELECTCOLUMNS(Product, "v", F(Product[Price]))',
  'EVALUATE ROW("d", NETWORKDAYS(DATE(2023,1,1),DATE(2024,1,1),1,{DATE(2023,1,2)}))',
  'DEFINE MEASURE Sales[AmountFP] = SUMX(Sales, Sales[Qty] * 1.2) EVALUATE SUMMARIZECOLUMNS(ROLLUPADDISSUBTOTAL(Category[Category], "ct", Product[Name], "pt"), "r", RANKX(ALLSELECTED(Category[Category]), [AmountFP]))',
  'EVALUATE TOPN(2, SUMMARIZECOLUMNS(Product[Name], "s", [Sales Amount]), [s], DESC) ORDER BY [s] DESC',
  'EVALUATE SUMMARIZECOLUMNS(Product[Color], "p", PERCENTILEX.INC(VALUES(Customer[City]), [Sales Amount], 0.3), "m", MEDIANX(VALUES(Customer[City]), [Sales Amount]))',
  'EVALUATE SUMMARIZECOLUMNS(Product[Color], "w", SWITCH(TRUE(), ISINSCOPE(Product[Color]), [Sales Amount], 1.5) / 3, "d", DIVIDE([Sales Amount], [Orders]))',
  'EVALUATE SUMMARIZECOLUMNS(Customer[City], "t", [Target], "n", CALCULATE([Sales Amount], ALLNOBLANKROW(Customer)))',
  'EVALUATE OFFSET(-1, ALL(Product[Name], Product[Price]), ORDERBY(Product[Price]))',
  'EVALUATE VAR t = FILTER(VALUES(Product[Color]), [Sales Amount] > 0) RETURN ADDCOLUMNS(t, "s", [Sales Amount], "n", COUNTROWS(t))',
  'EVALUATE ROW("y", TOTALYTD([Sales Amount], \'Date\'[Date]), "p", CALCULATE([Sales Amount], SAMEPERIODLASTYEAR(\'Date\'[Date])))',
  'SELECT Product.Color, AGG("Sales Amount") FROM model GROUP BY ALL ORDER BY 1',
];

test('every plan is well formed: as lowered, and after each pipeline, with no DAX operator left', () => {
  for (const q of QUERIES) {
    checkPlan(c.plan(q, { optimize: false }), { stage: `${q} as lowered` });
    for (const [mode, o] of Object.entries(MODES)) checkPlan(c.plan(q, o), { stage: `${q} ${mode}`, final: true });
  }
});

test('every plan comes back from Substrait as it went: unnested, optimized', () => {
  for (const q of QUERIES) for (const mode of Object.keys(MODES)) assert.equal(roundTrip(c, q, mode), null, `${q} (${mode})`);
});

test('portable exports do not silently require DAX extensions', () => {
  const q = 'EVALUATE ROW("s", SIN(1))';
  assert.throws(() => c.substrait(q), e => e.code === 'ERROR' && /dax_sin/.test(e.message));
  assert.deepEqual(c.substrait(q, { duckdbExtensions: true }).dax, ['dax_sin']);
});

test('the plan is independent of which dialect will print it', () => {
  const model = { tables: [{ name: 'T', columns: [{ name: 'K', type: 'int' }] }] };
  const compilers = ['duckdb', 'tsql', 'polars', 'sparksql'].map(dialect => createCompiler(model, { dialect }));
  for (const expr of ['ROW("v", TOJSON(VALUES(T[K])))', 'ROW("v", TOCSV(VALUES(T[K])))',
    'ADDCOLUMNS(VALUES(T[K]), "v", FIXED(1.5, T[K]))', 'ROW("v", SIN(1), "x", IF(TRUE(), 1, "x"))']) {
    const q = `EVALUATE ${expr}`;
    const plan = compiler => JSON.stringify(compiler.substrait(q, { duckdbExtensions: true }).plan);
    const expected = plan(compilers[0]);
    for (const compiler of compilers.slice(1)) {
      assert.ok(plan(compiler) === expected, `${compiler.dialect.name}: ${expr}`);
      const fn = expr.match(/TOJSON|TOCSV/)?.[0];
      if (fn) assert.throws(() => compiler.compile(q), e => e.code === 'ERROR' && e.message.includes(fn));
    }
  }
});

// A plan broken one way, and what the check says of it.
const Q = 'EVALUATE SUMMARIZECOLUMNS(Category[Category], "s", [Sales Amount], "o", [Orders])';
const broken = (q, mode, f) => {
  const p = c.plan(q, MODES[mode]);
  f(p);
  return () => checkPlan(p, { stage: 'broken', final: true });
};
const find = (r, k, seen = new Set()) => {
  if (!r || typeof r !== 'object' || seen.has(r)) return null;
  seen.add(r);
  if (r.k === k) return r;
  for (const x of [r.src, r.left, r.right, ...(r.srcs ?? []), ...(r.defs ?? []).map(d => d.rel)]) {
    const f = find(x, k, seen);
    if (f) return f;
  }
  return null;
};

test('the check finds a column read that no input has', () => {
  assert.throws(broken(Q, 'unnest', p => {
    const x = find(p, 'project');
    x.items[0] = { ...x.items[0], expr: { k: 'ref', col: { id: -1, name: 'ghost', t: 'int' }, t: 'int' } };
  }), /plan check \(broken\): project reads column ghost#-1, which none of its inputs has/);
});

test('the check finds a relation whose columns are not its operator\'s', () => {
  assert.throws(broken(Q, 'unnest', p => { const j = find(p, 'join'); j.cols = j.cols.slice(1); }), /join: its columns .* are not the left's then the right's/);
  assert.throws(broken(Q, 'unnest', p => { const a = find(p, 'aggregate'); a.cols = [...a.cols].reverse(); }), /aggregate: its columns .* are not its keys' then its aggregates'/);
  assert.throws(broken(Q, 'unnest', p => { const j = find(p, 'join'); j.cols = [...j.cols, j.cols[0]]; }), /join has a column twice/);
});

test('the check finds a union or a definition read wrong, and a DAX operator left after the passes', () => {
  const U = 'EVALUATE UNION(VALUES(Product[Color]), VALUES(Customer[City]))';
  assert.throws(broken(U, 'unnest', p => { const u = find(p, 'union'); u.picks[1] = u.picks[0]; }), /union: branch 2 gives a column it does not have/);
  const V = 'EVALUATE VAR t = FILTER(VALUES(Product[Color]), [Sales Amount] > 0) RETURN ADDCOLUMNS(t, "n", COUNTROWS(t))';
  assert.throws(broken(V, 'unnest', p => { const s = find(p, 'shared'); s.def = { rel: s.def.rel, n: 99 }; }), /a use of a definition the query does not have/);
  assert.throws(broken(Q, 'unnest', p => { p.items[1] = { ...p.items[1], expr: { k: 'fn', name: 'SUM', a: [], t: 'int' } }; }), /output still has DAX's fn SUM/);
  assert.throws(() => checkPlan({ k: 'project', cols: [] }), /the root is project, not output/);
});

// A total's measures are its rows: no one row crossed with them, nor applied to them, in any plan
// (a block of no FROM is one row; one row × R is R). Two groupings that are not one are crossed.
test('a total is its groupings: no one row under them, as lowered or after any pipeline', () => {
  const TOTALS = [
    'EVALUATE ROW("q", [Quantity], "s", [Sales Amount])',
    'EVALUATE { [Quantity] }',
    'EVALUATE SUMMARIZECOLUMNS("q", [Quantity])',
    'EVALUATE SUMMARIZECOLUMNS(ROLLUPADDISSUBTOTAL(Product[Color], "t"), "q", [Quantity])',
    'EVALUATE ROW("x", MAXX(VALUES(Product[Color]), [Quantity]))',
    'EVALUATE ROW("p", PERCENTILE.INC(Sales[Qty], 0.5), "q", [Quantity])',
    'EVALUATE ROW("d", DISTINCTCOUNT(Sales[CustomerKey]), "n", COUNTROWS(VALUES(Product[Color])))',
    'SELECT AGG(Quantity) AS q FROM m',
  ];
  for (const q of TOTALS) {
    for (const o of [{ optimize: false }, ...Object.values(MODES)]) assert.doesNotMatch(c.explain(q, o), /One row/, `${q} ${JSON.stringify(o)}`);
  }
  assert.equal(c.explain(TOTALS[5], MODES.unnest).match(/Cross join/g)?.length, 1, 'a percentile and a sum: two groupings, one cross join');
});

// Whether a table has its blank row is the model's, as Direct Lake has it (its relationships'
// integrity flags): no scan of a many side for keys the table lacks, wherever the statement asks it.
test('a table\'s blank row takes no test of the data', () => {
  const q = 'EVALUATE SUMMARIZECOLUMNS(Product[Color], "s", [Sales Amount], "n", COUNTROWS(VALUES(Product[Color])), "d", DISTINCTCOUNT(Product[Color]))';
  for (const o of [{ optimize: false }, ...Object.values(MODES)]) assert.doesNotMatch(c.explain(q, o), /ProductKey = BLANK/, JSON.stringify(o));
});
