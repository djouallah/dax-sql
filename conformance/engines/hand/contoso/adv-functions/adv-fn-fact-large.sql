-- FACT as a double past 20; past 170 it overflows: an error
WITH fact AS (SELECT n, (SELECT coalesce(product(i::DOUBLE ORDER BY i DESC), 1) FROM range(1, n + 1) r(i)) AS f FROM range(0, 172) t(n))
SELECT (SELECT f FROM fact WHERE n = 21), (SELECT f FROM fact WHERE n = 25), (SELECT f FROM fact WHERE n = 100),
  (SELECT CASE WHEN isinf(f * 171) THEN -1 ELSE f * 171 END FROM fact WHERE n = 170)
