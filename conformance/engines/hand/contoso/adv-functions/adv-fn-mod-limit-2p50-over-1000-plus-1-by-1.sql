-- DAX MOD: n - d * FLOOR(n / d), the divisor's sign
SELECT (1125899906843) - (1) * floor((1125899906843)::DOUBLE / (1))
