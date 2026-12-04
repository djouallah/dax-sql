// How the suite compares an answer's rows with another's (runner/run.mjs: with Power BI's;
// agree.mjs: one plan's with another's): as a multiset unless the query has an ORDER BY, numbers
// equal within 1e-9 of their size (whole numbers exactly).
import { createHash } from 'node:crypto';

export const close = (a, b) => {
  if (a === b) return true;
  // Two whole numbers are counts or keys: equal or not, however large.
  if (Number.isInteger(a) && Number.isInteger(b)) return false;
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
  return false;
};
// (A blank sorts apart from an empty text: a column holding both was matched by the order its
// rows came in.)
export const sortRows = rows => {
  const key = r => JSON.stringify(r.map(v => (v === null ? [0] : typeof v === 'number' ? Number(v.toPrecision(12)) : v)));
  return rows.map(r => [key(r), r]).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, r]) => r);
};
export const sameRows = (got, want, ordered) => {
  if (got.length !== want.length) return false;
  const g = ordered ? got : sortRows(got), w = ordered ? want : sortRows(want);
  return g.every((r, i) => r.length === w[i].length && r.every((v, j) => close(v, w[i][j])));
};
// An answer too large to keep (Power BI's at a scale factor: oracle/oracle.py --max-rows): its
// count of rows and a hash of them, numbers to 9 significant digits, sorted unless ordered. One
// row a line, so an answer of millions is hashed as it is read (oracle/digest.mjs).
export const rowKey = r => JSON.stringify(r.map(v => (typeof v === 'number' && Number.isFinite(v) ? Number(v.toPrecision(9)) : v)));
export const digestKeys = (keys, ordered) => {
  const h = createHash('sha1');
  for (const k of ordered ? keys : keys.sort()) h.update(`${k}\n`);
  return h.digest('hex');
};
export const digestRows = (rows, ordered) => digestKeys(rows.map(rowKey), ordered);
export const ordered = dax => /\bORDER\s+BY\b/i.test(dax.replace(/\/\/.*$/gm, ''));
