-- DAX MOD: n - d * FLOOR(n / d), the divisor's sign
SELECT (1125899910000) - (1) * floor((1125899910000)::DOUBLE / (1))
