import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { variantValue } from './variant.mjs';
import { connect } from 'iceblood';

// One session per model. Bind the original entity names, not rewritten SQL.
export async function open(duck) {
  const tables = (await duck.runAndReadAll('SHOW TABLES')).getRowsJS();
  const work = mkdtempSync(join(tmpdir(), 'dax-iceblood-'));
  const views = [];
  let con;
  async function close() {
    try { await con?.close(); }
    finally { rmSync(work, { recursive: true, force: true }); }
  }
  try {
    for (const [name] of tables) {
      const table = `"${name.replaceAll('"', '""')}"`;
      const file = `'${join(work, `${views.length}.parquet`).replaceAll('\\', '/').replaceAll("'", "''")}'`;
      await duck.run(`COPY ${table} TO ${file} (FORMAT PARQUET)`);
      views.push(`CREATE TEMP VIEW ${table} AS SELECT * FROM read_parquet(${file})`);
    }
  } catch (err) {
    await close();
    throw err;
  }
  async function run(sql) {
    if (!con || con.closed) {
      await con?.close();
      con = await connect({ workers: 2 });
      try {
        for (const view of views) await (await con.query(view)).values();
      } catch (err) {
        await con.close();
        throw new Error(`INPUT: Iceblood view setup: ${err.message}`, { cause: err });
      }
    }
    const signal = AbortSignal.timeout(30000);
    try {
      const result = await con.query(sql, [], { signal });
      const decimal = result.types.map(t => /^DECIMAL/i.test(t));
      const rows = await result.values();
      return rows.map(row => row.map((v, i) => decimal[i] && v != null ? Number(v) : variantValue(v)));
    } catch (err) {
      if (signal.aborted) throw Object.assign(new Error('timeout after 30 seconds'), { code: 'ETIMEOUT' });
      if (err.sqlstate === '08006' || con.closed) {
        await con.close();
        throw new Error(`the adapter stopped: ${err.message}`, { cause: err });
      }
      throw err;
    }
  }
  return { run, close };
}
