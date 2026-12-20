// Answer cells are scalars. Keep large whole numbers as numeric JSON tokens, not text
// (which DAX distinguishes from numbers). Node 18/20 lack rawJSON and reviver source.
export function stringifyAnswer(answer) {
  const json = JSON.stringify(answer, (_, v) => {
    // A double that would be printed as a large integer must still read back as a double.
    if (typeof v !== 'bigint' && !(Number.isInteger(v) && !Number.isSafeInteger(v) && Math.abs(v) < 1e21)) return v;
    const token = typeof v === 'bigint' ? String(v) : `${v}.0`;
    return JSON.rawJSON ? JSON.rawJSON(token) : { $number: token };
  });
  return JSON.rawJSON ? json : json.replace(/\{"\$number":"(-?\d+(?:\.0)?)"\}/g, '$1');
}

export function parseAnswer(text) {
  if (!/\d{16}/.test(text)) return JSON.parse(text);
  if (!JSON.rawJSON) {
    // Skip quoted strings and consume decimals and exponents in full.
    const tokens = /"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
    const tagged = text.replace(tokens, s => /^-?\d{16,}$/.test(s) && !Number.isSafeInteger(Number(s)) ? `{"$integer":"${s}"}` : s);
    return JSON.parse(tagged, (_, v) => v?.$integer === undefined ? v : BigInt(v.$integer));
  }
  return JSON.parse(text, (_, v, ctx) => typeof v === 'number' && !Number.isSafeInteger(v) && /^-?\d+$/.test(ctx.source) ? BigInt(ctx.source) : v);
}
