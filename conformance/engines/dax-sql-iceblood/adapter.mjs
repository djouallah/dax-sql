import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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
  async function start() {
    con = await connect({ workers: 2 });
    for (const sql of views) await (await con.query(sql)).values();
  }
  try {
    for (const [name] of tables) {
      const table = `"${name.replaceAll('"', '""')}"`;
      const file = `'${join(work, `${views.length}.parquet`).replaceAll('\\', '/').replaceAll("'", "''")}'`;
      await duck.run(`COPY ${table} TO ${file} (FORMAT PARQUET)`);
      views.push(`CREATE TEMP VIEW ${table} AS SELECT * FROM read_parquet(${file})`);
    }
    await start();
  } catch (err) {
    await close();
    throw err;
  }
  async function run(sql) {
    if (!con) await start();
    const signal = AbortSignal.timeout(30000);
    try {
      const result = await con.query(sql, [], { signal });
      const decimal = result.types.map(t => /^DECIMAL/i.test(t));
      const rows = await result.values();
      return rows.map(row => row.map((v, i) => decimal[i] && v != null ? Number(v) : v));
    } catch (err) {
      if (err.code === '08006') con = null;
      if (signal.aborted) throw Object.assign(new Error('timeout after 30 seconds'), { code: 'ETIMEOUT' });
      throw err;
    }
  }
  return { run, close };
}
