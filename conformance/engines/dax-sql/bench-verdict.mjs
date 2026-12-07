// bench.mjs's rule, for it and for stable's answer (conformance/tools/stable-answer.mjs): the head
// fails when the whole suite is more than 10% slower, or a query takes more than 1.5 times as
// long and 50 ms more (with no change, a query moves up to 1.3 times and 30 ms).
// timed: [key, { base, head }] (ms). Returns the slowdowns, each a line.
export const TOTAL = 1.10, QUERY = 1.5, MS = 50;

export function slowdowns(timed) {
  const sum = side => timed.reduce((n, [, b]) => n + b[side], 0);
  const [tb, th] = [sum('base'), sum('head')];
  const bad = [];
  if (th > TOTAL * tb) bad.push(`the suite takes ${(th / 1000).toFixed(1)} s, ${((th / tb - 1) * 100).toFixed(0)}% more than ${(tb / 1000).toFixed(1)} s`);
  for (const [k, b] of timed) if (b.head > QUERY * b.base && b.head - b.base > MS) bad.push(`${k}: ${b.head.toFixed(0)} ms, ${(b.head / b.base).toFixed(1)}x ${b.base.toFixed(0)} ms`);
  return bad;
}
