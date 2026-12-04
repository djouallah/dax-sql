-- n = 0 / 0: not a number, unequal to everything (itself too), a number, not blank
WITH v AS (SELECT CAST('nan' AS DOUBLE) AS n)
SELECT (n = n AND NOT isnan(n)), true, n IS NULL, (n > 0 AND NOT isnan(n)), (n < 0 AND NOT isnan(n)),
       CASE WHEN n = n AND NOT isnan(n) THEN 'num' ELSE 'nan' END
FROM v
