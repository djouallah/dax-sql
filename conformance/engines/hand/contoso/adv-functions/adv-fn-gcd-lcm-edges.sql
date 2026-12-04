-- GCD and LCM round their arguments; a negative is an error
SELECT gcd(0, 5), gcd(CAST(round(24.9) AS BIGINT), 36), lcm(0, 5), lcm(4, 6), CASE WHEN -4 < 0 THEN -1 END
