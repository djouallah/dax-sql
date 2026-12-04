-- DATESINPERIOD replaces the Quarter filter (marked Date table): every quarter, the blank row too,
-- gets the fiscal (June 30) YTD of the period's last date; TOPN 1 by it, then Quarter ASC (blank first).
WITH per AS (SELECT Date FROM "Date" WHERE Date > DATE '2023-06-17' - INTERVAL 3 MONTH AND Date <= DATE '2023-06-17'),
l AS (SELECT max(Date) AS d FROM per),
fy AS (SELECT make_date(CASE WHEN month(d) > 6 THEN year(d) ELSE year(d) - 1 END, 7, 1) AS lo, d AS hi FROM l),
v AS (SELECT sum(s.Quantity * s."Net Price") AS m0 FROM Sales s, fy
      WHERE s."Order Date" >= fy.lo AND s."Order Date" <= fy.hi AND s."Order Date" IN (SELECT Date FROM "Date")),
q AS (SELECT DISTINCT Quarter FROM "Date" UNION ALL SELECT NULL),
t AS (SELECT Quarter, m0 FROM q, v)
SELECT Quarter, m0 FROM (SELECT *, rank() OVER (ORDER BY m0 DESC NULLS LAST, Quarter ASC NULLS FIRST) AS r FROM t) WHERE r <= 1
