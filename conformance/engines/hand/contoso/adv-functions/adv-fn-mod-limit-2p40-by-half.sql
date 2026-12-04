-- DAX MOD: n - d * FLOOR(n / d), the divisor's sign
SELECT (549755813888) - (0.5) * floor((549755813888)::DOUBLE / (0.5))
