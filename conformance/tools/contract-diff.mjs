// What changed between two public surfaces (contract.mjs): the lines taken away and the lines added,
// a value changed being one of each. For stable's answer and a pull request's (tools/pr/facts.mjs).
const flat = (v, p = '') => (v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => flat(x, `${p}${Array.isArray(v) ? `[${k}]` : `.${k}`}`)) : [`${p} = ${JSON.stringify(v)}`]);
export function surfaceDiff(base, now) {
  const a = new Set(flat(base)), b = new Set(flat(now));
  return { removed: [...a].filter(x => !b.has(x)), added: [...b].filter(x => !a.has(x)) };
}
