-- FACT truncates; COMBIN, PERMUT round their arguments; FACT of a negative and COMBIN with k > n are errors
WITH fact AS (SELECT n, (SELECT coalesce(product(i::DOUBLE ORDER BY i DESC), 1) FROM range(1, n + 1) r(i)) AS f FROM range(0, 200) t(n))
SELECT
  (SELECT f FROM fact WHERE n = 0),
  (SELECT f FROM fact WHERE n = trunc(2.9)),
  (SELECT f FROM fact WHERE n = 170) > 1E+306,
  CASE WHEN -1 < 0 THEN -1 END,
  (SELECT a.f / (b.f * c.f) FROM fact a, fact b, fact c WHERE a.n = round(10.9) AND b.n = round(3.2) AND c.n = round(10.9) - round(3.2)),
  1.0,
  (SELECT a.f / b.f FROM fact a, fact b WHERE a.n = 5 AND b.n = 5 - 0),
  CASE WHEN 3 > 2 THEN -1 END
