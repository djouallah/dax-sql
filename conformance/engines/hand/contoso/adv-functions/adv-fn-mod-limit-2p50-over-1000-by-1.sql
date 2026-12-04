-- DAX MOD: n - d * FLOOR(n / d), the divisor's sign
SELECT (1125899906842) - (1) * floor((1125899906842)::DOUBLE / (1))
