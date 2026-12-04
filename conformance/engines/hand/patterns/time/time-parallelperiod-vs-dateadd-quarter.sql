-- 2024 by month: the whole previous quarter's sales, and the sales of the month three months back.
WITH m AS (SELECT "Year Month" AS ym, min("Date") AS first FROM "Date" WHERE Year = 2024 GROUP BY 1),
amt AS (SELECT s."Order Date" AS dt, s.Quantity * s."Net Price" AS a FROM Sales s),
g AS (SELECT m.ym,
  (SELECT sum(a) FROM amt WHERE date_trunc('quarter', amt.dt) = date_trunc('quarter', m.first) - INTERVAL 3 MONTH) AS ppq,
  (SELECT sum(a) FROM amt WHERE date_trunc('month', amt.dt) = m.first - INTERVAL 3 MONTH) AS dpq
  FROM m)
SELECT * FROM g WHERE ppq IS NOT NULL OR dpq IS NOT NULL ORDER BY ym
