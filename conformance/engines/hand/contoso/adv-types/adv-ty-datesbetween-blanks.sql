-- DATESBETWEEN: a blank start is the column's first date, a blank end its last; COUNTROWS of nothing is blank.
WITH d AS (SELECT "Date" AS d FROM "Date"), b AS (SELECT min(d) AS lo, max(d) AS hi FROM d),
cnt AS (
  SELECT (SELECT count(*) FROM d, b WHERE d.d BETWEEN b.lo AND DATE '2023-01-05') AS a,
         (SELECT count(*) FROM d, b WHERE d.d BETWEEN DATE '2024-12-28' AND b.hi) AS bb,
         (SELECT count(*) FROM d, b WHERE d.d BETWEEN b.lo AND b.hi) AS c,
         (SELECT count(*) FROM d WHERE d.d BETWEEN DATE '2024-02-01' AND DATE '2024-01-01') AS dd)
SELECT nullif(a, 0), nullif(bb, 0), nullif(c, 0), nullif(dd, 0),
  (SELECT sum(s.Amount) FROM Sales s, b WHERE s.OrderDate BETWEEN b.lo AND DATE '2023-06-30')
FROM cnt
