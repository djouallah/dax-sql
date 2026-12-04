-- DAX MOD: n - d * FLOOR(n / d), the divisor's sign
SELECT (1e10) - (7) * floor((1e10)::DOUBLE / (7))
