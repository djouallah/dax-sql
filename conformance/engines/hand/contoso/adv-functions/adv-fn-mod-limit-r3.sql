-- DAX MOD: n - d * FLOOR(n / d), the divisor's sign
SELECT (1125899999999) - (1) * floor((1125899999999)::DOUBLE / (1))
