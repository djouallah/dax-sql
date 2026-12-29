// What a pull request may do on its own (pr-verdict.yml), read from its files as text: nothing here
// runs its code.
//   classify(files)      each changed file by what can judge it: the suite, the tests, or the owner
//   isolation(now, was)  src/ and formats/ reaching out of the compiler (files, network, processes)
//   question(text)       whether a query may be sent to Power BI: DAX that reads, nothing else
import { lex } from '../../../src/lexer.js';

const QUERY = /^conformance\/queries\/([\w-]+)\/([\w-]+)\/([\w.-]+)\.(dax|sql)$/;
const CODE = /^(src\/.+|formats\/[^/]+)\.js$/;
const TEXT = /^(?!conformance\/).+\.md$|^conformance\/.+\.md$|^blog\//i;
// Code no query of the suite reaches: the other engines' dialects, views, explain, the formats.
// The unit tests are what runs it.
const NOT_QUERIED = /^(formats\/|src\/(dialects\/(tsql|polars|sparksql)|views|explain|options)\.js$)/;

export const isQueryCode = f => CODE.test(f) && !NOT_QUERIED.test(f);
export const parseQueryPath = f => { const m = QUERY.exec(f); return m && { model: m[1], family: m[2], id: m[3], ext: m[4] }; };

// files: [{ filename, status, previous_filename }] (GitHub's: added, modified, removed, renamed).
export function classify(files) {
  const out = { text: [], code: [], tests: [], queries: [], owner: [] };
  const kind = (f, status) => (TEXT.test(f) ? 'text' : CODE.test(f) ? 'code' : /^(test|formats\/test)\//.test(f) ? 'tests'
    : QUERY.test(f) && status === 'added' ? 'queries' : 'owner');
  for (const { filename, status, previous_filename: from } of files) {
    // (A file moved is one taken away and one added.)
    if (from && kind(from, 'removed') !== kind(filename, 'added')) out.owner.push(`${from} -> ${filename}`);
    else out[kind(filename, status === 'renamed' ? 'modified' : status)].push(filename);
  }
  return out;
}

// A job's result (GitHub's job): `setup failed` where it never came to its check, as when a download
// failed. That says nothing of the pull request: no result, and never a pass.
const SETUP = /^(Set up job|Initialize containers|(Run )?(actions|astral-sh)\/|Run (npm ci|pip install|git clone|git fetch)\b|Lean \(|TPC-DS SF1, cached)/;
export function resultOf({ conclusion, status, steps = [] }) {
  const first = steps.find(s => s.conclusion === 'failure');
  return conclusion === 'failure' && first && SETUP.test(first.name) ? 'setup failed' : conclusion ?? status;
}

// Whether the label `accepted`, put on by the event `put` (GitHub's), lets the checks `run` through: by the
// owner of the repository, after they began.
export const OWNER = 'djouallah';
export const acceptedBy = (put, run) => put?.actor?.login === OWNER && Date.parse(put.created_at) >= Date.parse(run.created_at);

// The compiler is text in, text out: it reads no file, no network, no environment. Each way out,
// where the pull request's file has it more often than main's (src/check.js reads one variable).
const WAYS_OUT = [
  [/\bprocess\b/g, 'process'], [/\bglobalThis\b/g, 'globalThis'], [/\beval\b/g, 'eval'], [/\bFunction\s*\(/g, 'Function()'],
  [/\.\s*constructor\b|\[\s*['"`]constructor/g, 'a constructor'], [/\bimport\s*\(/g, 'import()'], [/\bimport\s*\.\s*meta\b/g, 'import.meta'],
  [/\brequire\s*\(/g, 'require()'], [/\bfetch\s*\(/g, 'fetch()'],
  [/\b(XMLHttpRequest|WebSocket|WebAssembly|Worker|Deno|Bun|localStorage|indexedDB|navigator)\b/g, 'a host API'],
];
const code = text => text.replace(/^\s*(\/\/|\*|\/\*).*$/gm, '').replace(/\s\/\/ .*$/gm, '');
const packages = text => [...text.matchAll(/^\s*(?:import|export)\b[^;'"]*?['"]([^'"]+)['"]/gm)].map(m => m[1]).filter(s => !s.startsWith('.'));
export function isolation(now, was = {}) {
  const found = [];
  for (const [file, text] of Object.entries(now)) {
    const a = code(text), b = code(was[file] ?? '');
    for (const [re, what] of WAYS_OUT) if ((a.match(re) ?? []).length > (b.match(re) ?? []).length) found.push(`${file}: ${what}`);
    const had = new Set(packages(b));
    for (const s of packages(a)) if (!had.has(s)) found.push(`${file}: imports ${s}`);
  }
  return found;
}

// A stranger's query goes to Power BI over XMLA, where the same connection takes admin commands
// (XMLA, TMSL), and its answer is published: a DEFINE or EVALUATE only, and none of the functions
// that tell of the deployment or of who asks. Returns why not, or null.
const PRIVATE = /^(INFO(\..*)?|USERNAME|USERPRINCIPALNAME|USEROBJECTID|CUSTOMDATA|EXTERNALMEASURE|EVALUATEANDLOG)$/;
export function question(dax) {
  if (dax.length > 50000) return 'longer than 50,000 characters';
  let tokens;
  try { tokens = lex(dax); } catch (e) { return `not DAX: ${e.message.split('\n')[0]}`; }
  const word = t => (t?.t === 'id' && !t.q ? t.v.toUpperCase() : '');
  if (!['DEFINE', 'EVALUATE'].includes(word(tokens[0]))) return 'not a DEFINE or EVALUATE query';
  if (!tokens.some(t => word(t) === 'EVALUATE')) return 'no EVALUATE';
  const bad = tokens.find(t => PRIVATE.test(word(t)));
  if (bad) return `${bad.v} tells of the deployment or the user: not asked for a pull request`;
  if (tokens.some(t => t.t === 'param')) return 'has a parameter';
  return null;
}
