// Ensures a native Fabric Data Warehouse (`daxsql_wh`) exists in WS_ID, loads the SQLBI Contoso V2
// tables into it via server-side cross-database CTAS from the Lakehouse (TSQL_DB) so queries run
// on native V-Ordered Warehouse tables with auto-statistics, warms the tables, and writes
// TSQL_WH_HOST / TSQL_WH_DB to GITHUB_ENV.
//
//   WS_ID=... TSQL_DB=... TSQL_TOKEN=... node conformance/tools/sqlbi/sync-warehouse.mjs <size>
import { appendFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';

const size = process.argv[2] || '10m';
const WS_ID = process.env.WS_ID;
const LH_DB = process.env.TSQL_DB;
const WH_NAME = process.env.TSQL_WH_DB || `${LH_DB}_wh`;
const TSQL_TOKEN = process.env.TSQL_TOKEN;
if (!WS_ID || !LH_DB || !TSQL_TOKEN) throw new Error('WS_ID, TSQL_DB, and TSQL_TOKEN are required');

const TABLES = ['sales', 'product', 'customer', 'store', 'date', 'currencyexchange'];
const VERSION = `sqlbi-contoso-v2-${size}-wh-v1`;

const fabricToken = execSync(
  'az account get-access-token --resource https://api.fabric.microsoft.com --query accessToken -o tsv',
  { encoding: 'utf8' },
).trim();

async function fabricApi(method, url, body = null) {
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${fabricToken}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  return { status: res.status, headers: res.headers, json: text ? JSON.parse(text) : null, text };
}

async function ensureWarehouse() {
  const base = `https://api.fabric.microsoft.com/v1/workspaces/${WS_ID}/warehouses`;
  const list = async () => {
    const r = await fabricApi('GET', base);
    if (r.status >= 300) throw new Error(`GET warehouses failed (${r.status}): ${r.text}`);
    return r.json.value ?? [];
  };
  let wh = (await list()).find(w => w.displayName === WH_NAME);
  if (!wh) {
    console.log(`Creating Fabric Warehouse "${WH_NAME}" in workspace ${WS_ID}...`);
    const cr = await fabricApi('POST', base, { displayName: WH_NAME });
    if (cr.status === 202) {
      const loc = cr.headers.get('location') || cr.headers.get('operation-location');
      for (let i = 0; i < 60; i++) {
        await new Promise(r => setTimeout(r, 5000));
        if (loc) {
          const poll = await fabricApi('GET', loc);
          const st = poll.json?.status;
          if (st === 'Succeeded') break;
          if (st === 'Failed' || st === 'Cancelled') throw new Error(`Warehouse creation ${st}: ${poll.text}`);
        }
        wh = (await list()).find(w => w.displayName === WH_NAME);
        if (wh?.properties?.connectionString) break;
      }
    } else if (cr.status >= 300) {
      throw new Error(`POST warehouses failed (${cr.status}): ${cr.text}`);
    }
    wh = (await list()).find(w => w.displayName === WH_NAME);
  }
  // Wait for connectionString if freshly provisioned.
  for (let i = 0; i < 30 && !wh?.properties?.connectionString; i++) {
    await new Promise(r => setTimeout(r, 3000));
    wh = (await list()).find(w => w.displayName === WH_NAME);
  }
  const host = wh?.properties?.connectionString;
  if (!host) throw new Error(`Warehouse "${WH_NAME}" has no connectionString`);
  console.log(`Using Fabric Warehouse "${WH_NAME}" at ${host}`);
  return host;
}

const requireTsql = createRequire(new URL('../../engines/dax-sql-tsql/package.json', import.meta.url));
const { Connection, Request } = requireTsql('tedious');

function connect(host, db) {
  return new Promise((ok, fail) => {
    const conn = new Connection({
      server: host,
      authentication: { type: 'azure-active-directory-access-token', options: { token: TSQL_TOKEN } },
      options: { database: db, port: 1433, encrypt: true, connectTimeout: 30000, requestTimeout: 600000, abortTransactionOnError: null },
    });
    conn.on('connect', e => (e ? fail(e) : ok(conn)));
    conn.connect();
  });
}

function execSql(conn, sql) {
  return new Promise((ok, fail) => {
    const rows = [];
    const req = new Request(sql, e => (e ? fail(e) : ok(rows)));
    req.on('row', r => rows.push(r.map(c => c.value)));
    conn.execSqlBatch(req);
  });
}

const host = await ensureWarehouse();
const conn = await connect(host, WH_NAME);
const model = `sqlbi_${size}`;

try {
  await execSql(conn, `IF SCHEMA_ID('daxconf') IS NULL EXEC('CREATE SCHEMA daxconf');`);
  let current = null;
  try {
    const r = await execSql(conn, `SELECT "hash" FROM "daxconf"."${model}__data"`);
    current = r[0]?.[0] ?? null;
  } catch { /* not populated yet */ }

  if (current === VERSION) {
    console.log(`${WH_NAME}.${model}: native Warehouse tables up to date`);
  } else {
    for (const t of TABLES) {
      const dst = `"daxconf"."${model}_${t}"`;
      const src = `"${LH_DB}"."daxconf"."${model}_${t}"`;
      const t0 = performance.now();
      await execSql(conn, `DROP TABLE IF EXISTS ${dst};`);
      await execSql(conn, `CREATE TABLE ${dst} AS SELECT * FROM ${src};`);
      console.log(`CTAS ${dst} from ${src} in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
    }
    await execSql(conn, `DROP TABLE IF EXISTS "daxconf"."${model}__data";`);
    await execSql(conn, `CREATE TABLE "daxconf"."${model}__data" AS SELECT CAST('${VERSION}' AS VARCHAR(100)) AS "hash";`);
    console.log(`${WH_NAME}.${model}: native Warehouse tables synced`);
  }

  // Disable Result Set Caching so repeated runs measure true warm columnar execution
  // rather than cached final result sets (which skews manual vs auto-generated SQL).
  await execSql(conn, `ALTER DATABASE "${WH_NAME}" SET RESULT_SET_CACHING OFF;`);
  const rsc = await execSql(conn, `SELECT is_result_set_caching_on FROM sys.databases WHERE database_id = DB_ID();`);
  console.log(`${WH_NAME}: is_result_set_caching_on = ${rsc[0]?.[0]}`);

  // Warm all table columns, Warehouse SSD cache, and auto-created statistics before any timed run.
  const t0 = performance.now();
  const S = `"daxconf"."${model}_sales"`;
  const P = `"daxconf"."${model}_product"`;
  const C = `"daxconf"."${model}_customer"`;
  const ST = `"daxconf"."${model}_store"`;
  const D = `"daxconf"."${model}_date"`;
  const cnt = await execSql(conn, `
    SELECT COUNT_BIG(*),
           MIN("OrderKey"), MIN("LineNumber"), MIN("OrderDate"), MIN("DeliveryDate"),
           MIN("CustomerKey"), MIN("StoreKey"), MIN("ProductKey"), MIN("Quantity"),
           MIN("UnitPrice"), MIN("NetPrice"), MIN("UnitCost"), MIN("CurrencyCode"), MIN("ExchangeRate")
    FROM ${S};
  `);
  await execSql(conn, `
    SELECT c."Continent", c."Gender", p."CategoryName", p."Brand", d."Year", st."CountryName",
           COUNT_BIG(DISTINCT s."OrderKey") AS o, COUNT_BIG(DISTINCT s."CustomerKey") AS cu,
           SUM(s."Quantity" * s."NetPrice") AS sales
    FROM ${S} s
    LEFT JOIN ${C} c ON c."CustomerKey" = s."CustomerKey"
    LEFT JOIN ${P} p ON p."ProductKey" = s."ProductKey"
    LEFT JOIN ${D} d ON d."Date" = s."OrderDate"
    LEFT JOIN ${ST} st ON st."StoreKey" = s."StoreKey"
    WHERE d."Year" >= 1900 AND (p."Price" >= 0 OR p."Price" IS NULL) AND (c."Age" >= 0 OR c."Age" IS NULL)
    GROUP BY c."Continent", c."Gender", p."CategoryName", p."Brand", d."Year", st."CountryName";
  `);
  console.log(`Warmup (${cnt[0]?.[0]} sales rows + full column/stats hydration) in ${Math.round(performance.now() - t0)} ms`);
} finally {
  try { conn.close(); } catch {}
}

if (process.env.GITHUB_ENV) {
  appendFileSync(process.env.GITHUB_ENV, `TSQL_WH_HOST=${host}\nTSQL_WH_DB=${WH_NAME}\n`);
}
