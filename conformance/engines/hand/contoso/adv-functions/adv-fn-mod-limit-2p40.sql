-- DAX MOD: n - d * FLOOR(n / d), the divisor's sign
SELECT (1099511627776) - (7) * floor((1099511627776)::DOUBLE / (7))
