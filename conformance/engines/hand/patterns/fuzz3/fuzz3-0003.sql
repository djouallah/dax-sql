-- DATESINPERIOD on the marked Date table replaces every Date filter, Day Name too: each day name
-- (and the blank row) gets the same value over the 12 months to 2024-01-01. Budget reaches Date
-- through YearMonth. MAX(Budget) > 100: products whose sales fall in a segment; else the budget
-- allocated by day. TOPN 2 ascending, ties kept.
WITH per AS (SELECT * FROM "Date" WHERE Date > DATE '2024-01-01' - INTERVAL 12 MONTH AND Date <= DATE '2024-01-01'),
bud AS (SELECT * FROM Budget WHERE YearMonth IN (SELECT YearMonth FROM per)),
ps AS (SELECT s.ProductKey, sum(s.Quantity * s."Net Price") AS a FROM Sales s WHERE s."Order Date" IN (SELECT Date FROM per) GROUP BY 1),
spc AS (SELECT NULLIF(count(*), 0) AS n FROM ps WHERE EXISTS (SELECT 1 FROM Segments g WHERE ps.a >= g."Min Sales" AND ps.a < g."Max Sales")),
alloc AS (SELECT sum(b.amt * ds.n / dm.n) AS v
  FROM (SELECT YearMonth, count(*) AS n FROM per GROUP BY 1) ds
  JOIN (SELECT YearMonth, count(*) AS n FROM "Date" GROUP BY 1) dm USING (YearMonth)
  JOIN (SELECT YearMonth, sum(Budget) AS amt FROM Budget GROUP BY 1) b USING (YearMonth)),
val AS (SELECT CASE WHEN (SELECT max(Budget) FROM bud) > 100 THEN (SELECT n FROM spc) ELSE (SELECT v FROM alloc) END AS m0),
dn AS (SELECT DISTINCT "Day Name" AS d FROM "Date" UNION ALL SELECT NULL),
t AS (SELECT d, m0 FROM dn, val WHERE m0 IS NOT NULL)
SELECT d, m0 FROM (SELECT *, rank() OVER (ORDER BY m0 ASC) AS r FROM t) WHERE r <= 2
