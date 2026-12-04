-- PARALLELPERIOD(dates, n, grain): the date table's dates in the whole grains from the first visible date's grain
-- + n to the last visible date's grain + n; COUNTROWS of none is blank
WITH d AS (SELECT CAST("Date" AS DATE) AS d FROM "Date"),
sel AS (
  SELECT 'pm' AS k, d FROM d WHERE d BETWEEN DATE '2024-03-10' AND DATE '2024-03-15'
  UNION ALL SELECT 'nq', d FROM d WHERE d = DATE '2024-05-15'
  UNION ALL SELECT 'py', d FROM d WHERE d IN (DATE '2023-06-01', DATE '2024-06-01')
  UNION ALL SELECT 'zero', d FROM d WHERE d = DATE '2024-02-10'
  UNION ALL SELECT 'span', d FROM d WHERE d BETWEEN DATE '2024-01-20' AND DATE '2024-02-10'),
spec(k, n, g) AS (VALUES ('pm', -1, 'month'), ('nq', 2, 'quarter'), ('py', -1, 'year'), ('zero', 0, 'month'), ('span', 1, 'month')),
g AS (  -- each date's grain number
  SELECT g, d, CASE g WHEN 'month' THEN year(d) * 12 + month(d) WHEN 'quarter' THEN year(d) * 4 + quarter(d) ELSE year(d) END AS i
  FROM d CROSS JOIN (SELECT DISTINCT g FROM spec)),
b AS (SELECT s.k, s.n, s.g, min(g.i) AS lo, max(g.i) AS hi FROM sel JOIN spec s USING (k) JOIN g ON g.g = s.g AND g.d = sel.d GROUP BY ALL),
r AS (SELECT b.k, nullif(count(g.d), 0) AS n FROM b LEFT JOIN g ON g.g = b.g AND g.i BETWEEN b.lo + b.n AND b.hi + b.n GROUP BY b.k)
SELECT (SELECT n FROM r WHERE k = 'pm'), (SELECT n FROM r WHERE k = 'nq'), (SELECT n FROM r WHERE k = 'py'),
       (SELECT n FROM r WHERE k = 'zero'), (SELECT n FROM r WHERE k = 'span')
