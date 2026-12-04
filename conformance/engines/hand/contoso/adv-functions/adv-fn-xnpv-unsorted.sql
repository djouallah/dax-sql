-- XNPV discounts from the earliest date; XIRR: bisection of the rate until |NPV| < 1e-5.
WITH RECURSIVE cf(d, v) AS (VALUES (DATE '2024-06-01', 600.0), (DATE '2024-01-01', -1000.0), (DATE '2025-01-01', 600.0)),
t AS (SELECT CAST(date_diff('day', (SELECT min(d) FROM cf), d) AS DOUBLE) / 365 AS e, CAST(v AS DOUBLE) AS v FROM cf),
it(n, lo, hi, m, fm) AS (
  SELECT 0, 0.0::DOUBLE, 1.0::DOUBLE, 0.5::DOUBLE, (SELECT sum(v / power(1.5, e)) FROM t)
  UNION ALL
  SELECT n + 1, lo2, hi2, (lo2 + hi2) / 2, (SELECT sum(v / power(1 + (lo2 + hi2) / 2, e)) FROM t)
  FROM (SELECT n, CASE WHEN fm > 0 THEN m ELSE lo END AS lo2, CASE WHEN fm > 0 THEN hi ELSE m END AS hi2, fm FROM it)
  WHERE abs(fm) >= 1e-5 AND n < 200)
SELECT (SELECT sum(v / power(1.1, e)) FROM t), (SELECT m FROM it WHERE abs(fm) < 1e-5 ORDER BY n LIMIT 1)
