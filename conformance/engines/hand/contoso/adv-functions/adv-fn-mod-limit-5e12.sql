-- DAX MOD: n - d * FLOOR(n / d), the divisor's sign
SELECT (5e12) - (7) * floor((5e12)::DOUBLE / (7))
