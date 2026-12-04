-- DAX MOD: n - d * FLOOR(n / d), the divisor's sign
SELECT (1099511627775) - (1) * floor((1099511627775)::DOUBLE / (1))
