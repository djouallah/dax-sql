// The page's engine: Iceblood (https://github.com/nicosuave/iceblood) as WebAssembly, in a worker. It
// runs the DuckDB SQL unchanged. pages.yml builds it from a commit of its main into iceblood/, until a
// release has that commit. The page (site.js) and its check (conformance/tools/site-check.mjs) use this.
import { setup } from './contoso-v2.js';
import { arrowRows } from './code.js';

export const TABLES = ['sales', 'product', 'customer', 'store', 'date', 'currencyexchange'];

// SQLBI's Contoso V2 100k as Parquet (about 5 MB), which the site is deployed with, or null without it.
async function parquet() {
  try {
    return await Promise.all(TABLES.map(async t => {
      const res = await fetch(`data/${t}.parquet`);
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${t}.parquet`);
      return [t, await res.arrayBuffer()];
    }));
  } catch { return null; }
}

// A connection to an engine of its own, with the model's tables: the Parquet, or the embedded sample.
export async function openEngine() {
  const { connect } = await import('./iceblood/index.js');
  const [con, files] = await Promise.all([connect({ bigint: false }), parquet()]);
  try {
    for (const [t, data] of files ?? []) {
      const url = await con.addFile(`${t}.parquet`, data);
      await con.query(`CREATE TEMP VIEW "${t}" AS SELECT * FROM read_parquet('${url}')`);
    }
    if (!files) for (const sql of setup) await con.query(sql);
  } catch (e) {
    await con.close();
    throw e;
  }
  return con;
}

export const queryRows = async (con, sql) => arrowRows(await (await con.query(sql)).arrow());
