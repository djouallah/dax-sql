-- DAX MOD: n - d * FLOOR(n / d), the divisor's sign
SELECT (1.12e12) - (1) * floor((1.12e12)::DOUBLE / (1))
