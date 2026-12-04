-- DAX MOD: n - d * FLOOR(n / d), the divisor's sign
SELECT (1125899906850) - (1) * floor((1125899906850)::DOUBLE / (1))
