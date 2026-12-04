-- DAX MOD: n - d * FLOOR(n / d), the divisor's sign
SELECT (1099511627777) - (1) * floor((1099511627777)::DOUBLE / (1))
