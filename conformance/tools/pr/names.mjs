// node --test --test-reporter=./conformance/tools/pr/names.mjs: each test's name and whether it
// passed, a line of JSON each, for facts.mjs to compare two runs. A file that does not load is one
// failed test, named by the file.
import { relative, sep } from 'node:path';

const path = f => relative(process.cwd(), f).split(sep).join('/');
export default async function* names(source) {
  for await (const { type, data } of source) {
    if ((type !== 'test:pass' && type !== 'test:fail') || data.nesting !== 0) continue;
    const file = data.file ? path(data.file) : '';
    const why = data.details?.error?.cause?.message ?? data.details?.error?.message ?? '';
    yield `${JSON.stringify({ file, name: data.name.endsWith('.test.js') ? '(the file does not load)' : data.name, ok: type === 'test:pass' || !!data.todo, why: String(why).split('\n')[0].slice(0, 200) })}\n`;
  }
}
