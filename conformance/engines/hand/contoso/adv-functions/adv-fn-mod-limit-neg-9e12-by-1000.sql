-- DAX MOD: n - d * FLOOR(n / d), the divisor's sign
SELECT (-9e12) - (1000) * floor((-9e12)::DOUBLE / (1000))
