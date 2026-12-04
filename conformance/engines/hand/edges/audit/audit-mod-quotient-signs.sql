-- MOD(a, b) = a - b * FLOOR(a / b); QUOTIENT truncates toward zero.
SELECT CAST(a1 - b1 * floor(a1 / b1) AS BIGINT), CAST(a2 - b2 * floor(a2 / b2) AS BIGINT),
       CAST(trunc(a3 / b3) AS BIGINT), CAST(trunc(a4 / b4) AS BIGINT)
FROM (VALUES (-7, 3, 7, -3, -7, 2, 7, 1)) v(a1, b1, a2, b2, a3, b3, a4, b4)
