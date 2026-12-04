-- MOD takes the divisor's sign (n - d * FLOOR(n / d)); QUOTIENT truncates toward zero; MOD of BLANK is BLANK
SELECT -3 - 2 * floor(-3 / 2), 3 - (-2) * floor(3 / -2), 5.5 - 2 * floor(5.5 / 2), -5.5 - 2 * floor(-5.5 / 2),
  trunc(-7 / 2)::BIGINT, trunc(7 / -2)::BIGINT, trunc(7.9 / 2.1)::BIGINT, NULL::BIGINT - 3 * floor(NULL::BIGINT / 3)
