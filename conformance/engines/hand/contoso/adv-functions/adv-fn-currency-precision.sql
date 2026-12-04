-- CURRENCY: the double times 10^4 rounded half away from zero; arithmetic on fixed decimals.
WITH v(x) AS (SELECT 1)
SELECT round(CAST(1.23456 AS DOUBLE) * 10000) / 10000, round(CAST(0.00005 AS DOUBLE) * 10000) / 10000,
       round(CAST(0.00015 AS DOUBLE) * 10000) / 10000, round(CAST(-1.23455 AS DOUBLE) * 10000) / 10000,
       round(CAST(10 AS DECIMAL(18, 4)) / 3, 4), CAST(1.5 AS DECIMAL(18, 4)) * CAST(1.5 AS DECIMAL(18, 4)), CAST('2.5' AS DECIMAL(18, 4))
