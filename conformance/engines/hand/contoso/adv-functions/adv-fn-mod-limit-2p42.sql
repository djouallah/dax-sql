-- DAX MOD: n - d * FLOOR(n / d), the divisor's sign
SELECT (4398046511104) - (7) * floor((4398046511104)::DOUBLE / (7))
