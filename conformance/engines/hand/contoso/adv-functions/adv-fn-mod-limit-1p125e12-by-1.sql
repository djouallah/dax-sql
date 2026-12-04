-- DAX MOD: n - d * FLOOR(n / d), the divisor's sign
SELECT (1.125e12) - (1) * floor((1.125e12)::DOUBLE / (1))
