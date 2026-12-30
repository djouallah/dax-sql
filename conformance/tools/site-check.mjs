// The site's queries, run in Chrome as the page runs them (docs/engine.js), each held to DuckDB's rows
// on the same data: the walkthrough, the playground's examples in both languages and the 50 SQLBI
// queries over the site's Parquet; the walkthrough and the playground again over the embedded sample.
// Then the page itself. One query that differs or stops the engine fails the check (pages.yml).
//
//   npm install --no-save playwright-core && node conformance/tools/site-check.mjs <built site>
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DuckDBInstance } from '@duckdb/node-api';
import { chromium } from 'playwright-core';
import { ordered, sameRows } from './rows.mjs';
import { QUERIES } from './sqlbi/queries.mjs';

const site = resolve(process.argv[2] ?? '_site');
const load = f => import(pathToFileURL(join(site, f)));
const { createCompiler } = await load('src/index.js');
const { tmslToModel } = await load('formats/tmsl.js');
const { bim, setup } = await load('contoso-v2.js');
const { formatDax } = await load('code.js');
const { TABLES } = await load('engine.js');
const ex = await load('examples.js');

const compiler = createCompiler(tmslToModel(bim), { dialect: 'duckdb' });
const compiled = (name, text) => ({ name, sql: compiler.compile(text).sql, ordered: ordered(text) });
const examples = [
  ...ex.problem.filter(p => p.sql || p.dax).map(p => {
    const name = `walkthrough: ${p.title}`;
    return p.sql ? { name, sql: p.sql, ordered: ordered(p.sql) } : compiled(name, p.dax);
  }),
  ...ex.playground.flatMap(([name, text, dax]) => [compiled(`playground: ${name}`, text), ...(dax ? [compiled(`playground, DAX: ${name}`, formatDax(dax))] : [])]),
];
const sqlbi = QUERIES.map(q => compiled(`SQLBI: ${q.id}`, q.dax));

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
let withParquet = true;
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (path === '/favicon.ico') { res.writeHead(204).end(); return; }
  if (path === '/blank') { res.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html>'); return; }
  const file = resolve(join(site, path === '/' ? 'index.html' : path));
  try {
    if (!file.startsWith(site + sep) || (!withParquet && file.endsWith('.parquet'))) throw new Error('not served');
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch { res.writeHead(404).end(); }
});
await new Promise(done => { server.listen(0, '127.0.0.1', done); });
const origin = `http://127.0.0.1:${server.address().port}`;

// Both engines' values as the page shows them: a day as its date, any other time as its text.
const plain = v => {
  if (typeof v === 'bigint') return Number(v);
  if (v instanceof Date) v = v.toISOString().replace('T', ' ').replace(/\.000Z$|Z$/, '');
  return typeof v === 'string' ? v.replace(/^(\d{4}-\d\d-\d\d) 00:00:00$/, '$1') : v;
};
const plainRows = rows => rows.map(r => r.map(plain));

const failures = [];
const browser = await chromium.launch({ channel: 'chrome' });
async function compare(data, tables, queries) {
  const duck = await (await DuckDBInstance.create(':memory:')).connect();
  for (const sql of tables) await duck.run(sql);
  const page = await browser.newPage();
  await page.goto(`${origin}/blank`);
  await page.evaluate(async () => { window.engine = await import('/engine.js'); window.con = await window.engine.openEngine(); });
  let matched = 0;
  for (const q of queries) {
    const want = plainRows((await duck.runAndReadAll(q.sql)).getRowsJS());
    const got = await page.evaluate(async sql => {
      if (window.con.closed) window.con = await window.engine.openEngine();
      const late = new Promise((_, no) => { setTimeout(() => no(new Error('no answer in 60 seconds')), 60000); });
      try { return await Promise.race([window.engine.queryRows(window.con, sql), late]); } catch (e) {
        if (/no answer/.test(e.message)) await window.con.close();
        return { error: e.message };
      }
    }, q.sql);
    if (got.error) failures.push(`${data}: ${q.name}: ${got.error}`);
    else if (!sameRows(plainRows(got.rows), want, q.ordered)) failures.push(`${data}: ${q.name}: Iceblood ${JSON.stringify(got.rows.slice(0, 3))} (${got.rows.length} rows), DuckDB ${JSON.stringify(want.slice(0, 3))} (${want.length} rows)`);
    else matched++;
  }
  await page.close();
  duck.closeSync();
  console.log(`${data}: ${matched} of ${queries.length} queries give DuckDB's rows`);
}

try {
  for (const t of TABLES) if (!existsSync(join(site, `data/${t}.parquet`))) throw new Error(`no data/${t}.parquet in ${site}`);
  await compare('Parquet', TABLES.map(t => `CREATE TABLE "${t}" AS SELECT * FROM read_parquet('${join(site, `data/${t}.parquet`).replaceAll('\\', '/').replaceAll("'", "''")}')`), [...examples, ...sqlbi]);
  withParquet = false;
  await compare('Embedded sample', setup, examples);
  withParquet = true;

  // The page: its rows in the playground and in the walkthrough, and nothing in the console.
  const page = await browser.newPage();
  page.on('pageerror', e => failures.push(`page: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') failures.push(`page: ${m.text()} ${m.location().url}`); });
  await page.goto(`${origin}/?run`);
  await page.locator('#pg-rows tbody tr').first().waitFor({ timeout: 60000 });
  await page.goto(`${origin}/?run#problem`);
  await page.locator('#p-rows tbody tr').first().waitFor({ timeout: 60000 });
  console.log('The page shows rows in the playground and in the walkthrough');
} catch (e) {
  failures.push(e.message);
} finally {
  await browser.close();
  server.close();
}
for (const f of failures) console.log(`FAILED ${f}`);
process.exitCode = failures.length ? 1 : 0;
