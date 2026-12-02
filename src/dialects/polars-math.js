// DAX's math functions past the common plan, as Polars SQL writes them (its SQL has the circular
// functions, EXP and LN, BIT_AND, BIT_OR and XOR; the hyperbolic ones from EXP and LN).
const d = x => `CAST(${x} AS DOUBLE PRECISION)`;
const whole = x => `CAST(SIGN(${d(x)}) * FLOOR(ABS(${d(x)}) + 0.5) AS BIGINT)`;

export const POLARS_MATH = new Set(['SIN', 'COS', 'TAN', 'ASIN', 'ACOS', 'ATAN', 'COT', 'ACOT', 'SINH', 'COSH', 'TANH',
  'ASINH', 'ACOSH', 'ATANH', 'COTH', 'ACOTH', 'DEGREES', 'RADIANS', 'SQRTPI', 'BITAND', 'BITOR', 'BITXOR', 'UNICHAR']);

export function polarsMath(name, [x, y]) {
  const f = name.slice(4), v = d(x);
  switch (f) {
    case 'sin': case 'cos': case 'tan': case 'asin': case 'acos': case 'atan': case 'cot': case 'degrees': case 'radians':
      return `${f.toUpperCase()}(${v})`;
    case 'acot': return `ATAN2(1, ${v})`;
    case 'sinh': return `((EXP(${v}) - EXP(-${v})) / 2)`;
    case 'cosh': return `((EXP(${v}) + EXP(-${v})) / 2)`;
    case 'tanh': return `((EXP(2 * ${v}) - 1) / (EXP(2 * ${v}) + 1))`;
    case 'coth': return `((EXP(2 * ${v}) + 1) / (EXP(2 * ${v}) - 1))`;
    case 'asinh': return `LN(${v} + SQRT(${v} * ${v} + 1))`;
    case 'acosh': return `LN(${v} + SQRT(${v} * ${v} - 1))`;
    case 'atanh': return `(0.5 * LN((1 + ${v}) / (1 - ${v})))`;
    case 'acoth': return `(0.5 * LN((${v} + 1) / (${v} - 1)))`;
    case 'sqrtpi': return `SQRT(PI() * ${v})`;
    case 'unichar': return `CHR(CAST(${x} AS INTEGER))`;
    // A number rounded to a whole one (Power BI: BITAND(5.7, 3) is 2).
    case 'bitand': return `BIT_AND(${whole(x)}, ${whole(y)})`;
    case 'bitor': return `BIT_OR(${whole(x)}, ${whole(y)})`;
    case 'bitxor': return `XOR(${whole(x)}, ${whole(y)})`;
  }
  return undefined;
}
