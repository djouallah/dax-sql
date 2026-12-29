// What pr.yml's compare job found (compare.sh), as one file for the verdict (verdict.mjs):
//   compare    main and the pull request on random and new queries (compare.mjs)
//   tests      `promises`: main's tests its code fails; `behavior`: its own tests that main's code fails
//   contract   the public surface taken away or added (contract.mjs)
//   unreached  its new lines of code that nothing ran: no query of the suite, none of its own, no
//              random one; for code no query reaches (rules.mjs isQueryCode), no unit test
//
//   node conformance/tools/pr/facts.mjs <what compare.sh's parts left> <the pull request's tree> <out file>
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { surfaceDiff } from '../contract-diff.mjs';
import { parseAnswer, stringifyAnswer } from '../answers.mjs';
import { isQueryCode } from './rules.mjs';

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 });

// The lines a unified diff with no context adds: { file: [line numbers] }.
export function addedLines(diff) {
  const out = {};
  let file = null;
  for (const l of diff.split('\n')) {
    if (l.startsWith('+++ ')) file = l.startsWith('+++ b/') ? l.slice(6).trim() : null;
    const m = /^@@ -\S+ \+(\d+)(?:,(\d+))? @@/.exec(l);
    if (m && file) (out[file] ??= []).push(...Array.from({ length: Number(m[2] ?? 1) }, (_, i) => Number(m[1]) + i));
  }
  return out;
}

// V8's coverage of a file (NODE_V8_COVERAGE): which of its characters ran, in any process.
// A function's ranges follow the ones that hold them, so the last to cover a character is its own.
export function reach(ran, functions, length) {
  const now = new Uint8Array(length);
  for (const f of functions) for (const r of f.ranges) now.fill(r.count > 0 ? 1 : 0, r.startOffset, r.endOffset);
  for (let i = 0; i < length; i++) if (now[i]) ran[i] = 1;
  return ran;
}
export function coverage(pairs) {
  const files = new Map();
  for (const [dir, root] of pairs) {
    if (!existsSync(dir)) continue;
    const base = `${pathToFileURL(resolve(root)).href}/`;
    for (const f of readdirSync(dir)) for (const { url, functions } of JSON.parse(readFileSync(join(dir, f), 'utf8')).result) {
      const name = url.startsWith(base) ? url.slice(base.length) : '';
      if (!/^(src|formats)\//.test(name)) continue;
      const length = readFileSync(join(root, name), 'utf8').length;
      files.set(name, reach(files.get(name) ?? new Uint8Array(length), functions, length));
    }
  }
  return files;
}

// Of a file's new lines, those with code that did not run, a run of them as one.
export function dark(text, lines, ran) {
  const out = [], starts = [0];
  for (let i = text.indexOf('\n'); i >= 0; i = text.indexOf('\n', i + 1)) starts.push(i + 1);
  let comment = false;
  const wanted = new Set(lines);
  text.split('\n').forEach((line, n) => {
    // The line's code, its comments blanked out.
    let code = line;
    if (comment) { const e = line.indexOf('*/'); if (e < 0) return; code = ' '.repeat(e + 2) + line.slice(e + 2); comment = false; }
    code = code.replace(/\/\*.*?\*\//g, m => ' '.repeat(m.length)).replace(/(^|\s)\/\/.*$/, m => ' '.repeat(m.length));
    const open = code.search(/(^|\s)\/\*/);
    if (open >= 0) { code = code.slice(0, open); comment = true; }
    if (!wanted.has(n + 1)) return;
    const missed = [...code].map((c, i) => (ran?.[starts[n] + i] ? ' ' : c)).join('');
    // (A brace alone is where a block ends, after its return.)
    if (!/[\w$]/.test(missed.replace(/\belse\b/g, ''))) return;
    const prev = out.at(-1);
    if (prev && prev.line + prev.lines === n + 1) prev.lines++;
    else out.push({ line: n + 1, lines: 1, text: line.trim() });
  });
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [dir, tree, out] = process.argv.slice(2);
  const ran = (kind, root) => readdirSync(dir).filter(d => d.startsWith(kind)).map(d => [join(dir, d), root]);
  const lines = f => (existsSync(join(dir, f)) ? readFileSync(join(dir, f), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : []);
  const json = f => JSON.parse(readFileSync(join(dir, f), 'utf8'));
  const id = t => `${t.file}: ${t.name}`;

  // (compare.sh has run what there is to run: main's tests it changed or took away.)
  const promised = lines('main-tests.jsonl'), own = lines('own-tests.jsonl');
  if (!own.length) throw new Error('the tests left no names');
  const passes = new Set(own.filter(t => t.ok).map(id)), onMain = lines('own-tests-on-main.jsonl');
  const loads = new Set(own.map(t => t.file));
  const tests = {
    promises: promised.filter(t => !t.ok).map(id),
    // (A file that main's code cannot load: all of it is new.)
    behavior: onMain.filter(t => !t.ok && (passes.has(id(t)) || (t.name.startsWith('(') && loads.has(t.file)))).map(id),
  };

  const queried = coverage(ran('queries', '.')), tested = coverage([...ran('queries', '.'), ...ran('units', tree)]);
  if (!queried.size) throw new Error('the suite left no coverage');
  const unreached = Object.entries(addedLines(git('diff', '-U0', '--no-color', '--no-renames', 'HEAD^1', 'HEAD', '--', 'src', ':(glob)formats/*.js')))
    .flatMap(([file, ls]) => dark(readFileSync(file, 'utf8'), ls, (isQueryCode(file) ? queried : tested).get(file)).map(x => ({ file, ...x })));

  const facts = {
    base: git('rev-parse', 'HEAD^1').trim(), head: git('rev-parse', 'HEAD').trim(), tests, unreached,
    contract: surfaceDiff(json('contract-main.json'), json('contract-pr.json')),
    ...parseAnswer(readFileSync(join(dir, 'compare.json'), 'utf8')),
  };
  // No pull request (pr-selftest.yml): what GitHub would say of its files, and their text.
  if (process.env.PR_REPLAY) {
    const show = (rev, f) => { try { return git('show', `${rev}:${f}`); } catch { return ''; } };
    const files = git('diff', '--name-status', '--no-renames', 'HEAD^1', 'HEAD').trim().split('\n').filter(Boolean).map(l => l.split('\t'))
      .map(([s, filename]) => ({ filename, status: { A: 'added', D: 'removed' }[s] ?? 'modified' }));
    facts.replay = { files, now: Object.fromEntries(files.map(f => [f.filename, show('HEAD', f.filename)])), was: Object.fromEntries(files.map(f => [f.filename, show('HEAD^1', f.filename)])) };
  }
  writeFileSync(out, stringifyAnswer(facts));
  console.log(JSON.stringify({ promises: tests.promises.length, behavior: tests.behavior.length, unreached: unreached.length, contract: facts.contract }, null, 1));
  for (const u of unreached) console.log(`nothing ran ${u.file}:${u.line} ${u.text}`);
}
