-- DAX MOD: n - d * FLOOR(n / d), the divisor's sign
SELECT (9.9e11) - (1) * floor((9.9e11)::DOUBLE / (1))
