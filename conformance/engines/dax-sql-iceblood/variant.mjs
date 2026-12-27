// Iceblood returns a VARIANT as its Parquet binary encoding, { metadata, value }: the scalar it
// holds, as the JS value a column of that type gives. Any other value is returned as it is.
// https://github.com/apache/parquet-format/blob/master/VariantEncoding.md
export function variantValue(v) {
  if (!(v?.value instanceof Uint8Array && v.metadata instanceof Uint8Array)) return v;
  const bytes = v.value;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const text = (from, length) => new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes.subarray(from, from + length));
  const basic = bytes[0] & 3;
  const kind = bytes[0] >> 2;
  if (basic === 1) return text(1, kind);
  if (basic !== 0) throw new Error('VARIANT: an object or an array, not a scalar');
  const decimal = unscaled => Number(`${unscaled}e-${bytes[1]}`);
  const micros = n => new Date(Number(n / 1000n));
  switch (kind) {
    case 0: return null;
    case 1: return true;
    case 2: return false;
    case 3: return view.getInt8(1);
    case 4: return view.getInt16(1, true);
    case 5: return view.getInt32(1, true);
    case 6: return view.getBigInt64(1, true);
    case 7: return view.getFloat64(1, true);
    case 8: return decimal(view.getInt32(2, true));
    case 9: return decimal(view.getBigInt64(2, true));
    case 10: return decimal((view.getBigInt64(10, true) << 64n) | view.getBigUint64(2, true));
    case 11: return new Date(view.getInt32(1, true) * 86400000);
    case 12: case 13: return micros(view.getBigInt64(1, true));
    case 14: return view.getFloat32(1, true);
    case 16: return text(5, view.getUint32(1, true));
    case 18: case 19: return micros(view.getBigInt64(1, true) / 1000n);
    default: throw new Error(`VARIANT: primitive type ${kind} is not read`);
  }
}
