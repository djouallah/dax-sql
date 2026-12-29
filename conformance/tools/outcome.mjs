// Whether an engine's answer is Power BI's: the rule of the suite (runner/run.mjs) and of a pull
// request's verdict (tools/pr/verdict.mjs). q: { dax, hash, expect }; g: Power BI's answer (a
// golden); a: the engine's. Rows are compared by rows.mjs: as a multiset unless the query has an
// ORDER BY, numbers within 1e-9.
import { sameRows, ordered, digestRows, explainRows } from './rows.mjs';
import { stringifyAnswer } from './answers.mjs';

// Rows as Power BI's answer kept as a count and hash has them (a row of another width: -1).
export const digestOf = (rows, width, q) => (rows.every(r => Array.isArray(r) && r.length === width)
  ? { n: rows.length, digest: digestRows(rows, ordered(q.dax)) } : { n: -1, digest: null });

// An error that is no rejection of the query (expect: error): an engine saying it does not
// compile it yet ("does not work yet"; an ERROR that is Power BI's own, a date too old to
// carry, is a rejection), INPUT, TOO_LARGE or CATALOG, a timeout, no answer.
const NO_REJECTION = /^ERROR: .*does not work yet|^(INPUT|TOO_LARGE|CATALOG|ETIMEOUT): |^timeout|^no answer from the adapter|^the adapter stopped|^the Polars worker ended/i;

export function outcome(q, g, a = { error: 'no answer from the adapter' }) {
  // kind: differs (an answer, not Power BI's), error (no answer: the engine or the runner says why)
  // or timeout (for site-results.mjs, the site's Engines tab).
  const no = (detail, kind = 'error') => ({ match: false, detail, kind: kind === 'error' && /^(ETIMEOUT: )?timeout/i.test(detail) ? 'timeout' : kind });
  // A wrong answer: what differs in words on the first line, the rows themselves after it.
  const differs = (prefix, got, want) => no(`${prefix}${explainRows(got, want.rows, want.columns, ordered(q.dax))}\n    got ${stringifyAnswer(got).slice(0, 400)}\n    want ${stringifyAnswer(want.rows).slice(0, 400)}`, 'differs');
  if (!g || g.hash !== q.hash) return no(`no Power BI answer for this version of the query yet (engine: ${a.error ?? `${a.rows?.length} rows`})`);
  if (g.error) {
    if (q.expect !== 'error') return no(`Power BI rejects the query, which does not say expect: error: ${g.error}`);
    if (!a.error) return no(`rows where Power BI raises: ${g.error}`, 'differs');
    // The engine rejects it too: its own error. Not a query it does not compile yet, a call it
    // does not take, a timeout or an adapter that gave no answer: none is the rule of DAX.
    return NO_REJECTION.test(a.error) ? no(`${a.error} (Power BI raises: ${g.error})`) : { match: true };
  }
  if (a.error) return no(a.error);
  // Several EVALUATEs: each result Power BI's, in order.
  if (g.results) {
    if (!Array.isArray(a.results) || a.results.length !== g.results.length) return no(`${g.results.length} results (one for each EVALUATE), got ${a.results?.length ?? 1}`, 'differs');
    for (let i = 0; i < g.results.length; i++) {
      const x = a.results[i], w = g.results[i];
      if (!Array.isArray(x.rows) || x.columns?.length !== w.columns.length) return no(`result ${i + 1}: the answer does not have the shape of the table`);
      if (w.digest) {
        const d = x.digested ?? digestOf(x.rows, w.columns.length, q);
        if (d.n !== w.n) return no(`result ${i + 1}: Power BI has ${w.n} rows, the engine ${d.n}`, 'differs');
        if (d.digest !== w.digest) return no(`result ${i + 1}: ${d.n} rows, not Power BI's (their hash)`, 'differs');
        continue;
      }
      if (!sameRows(x.rows, w.rows, ordered(q.dax))) return differs(`result ${i + 1}: `, x.rows, w);
    }
    return { match: true };
  }
  if (!Array.isArray(a.rows) || !Array.isArray(a.columns) || a.columns.length !== g.columns.length
    || !a.rows.every(row => Array.isArray(row) && row.length === g.columns.length)) return no('the answer does not have the shape of a table');
  // Power BI's answer kept as its count of rows and their hash (tools/rows.mjs digestRows).
  if (g.digest) {
    const d = a.digested ?? digestOf(a.rows, g.columns.length, q);
    if (d.n !== g.n) return no(`Power BI has ${g.n} rows, the engine ${d.n}`, 'differs');
    return d.digest === g.digest ? { match: true } : no(`${g.n} rows, not Power BI's (their hash)`, 'differs');
  }
  if (sameRows(a.rows, g.rows, ordered(q.dax))) return { match: true };
  return differs('', a.rows, g);
}
