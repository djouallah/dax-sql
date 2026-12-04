-- DAX MOD: n - d * FLOOR(n / d), the divisor's sign
SELECT (1125899990000) - (1) * floor((1125899990000)::DOUBLE / (1))
