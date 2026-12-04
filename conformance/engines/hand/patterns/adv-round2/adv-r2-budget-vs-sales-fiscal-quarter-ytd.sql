-- By fiscal year and quarter: from the July 1st starting the fiscal year of the quarter's last date
-- up to that date, the budget (by the months of those dates) and the sales; sales over budget.
WITH q AS (SELECT "Fiscal Year" AS fy, "Fiscal Quarter" AS fq, max("Date") AS hi FROM "Date" GROUP BY ALL),
q2 AS (SELECT *, make_date(CASE WHEN month(hi) > 6 THEN year(hi) ELSE year(hi) - 1 END, 7, 1) AS lo FROM q),
r AS (SELECT fy, fq,
  (SELECT sum(Budget) FROM Budget WHERE YearMonth IN (SELECT YearMonth FROM "Date" WHERE "Date" BETWEEN lo AND hi)) AS b,
  (SELECT sum(Quantity * "Net Price") FROM Sales WHERE "Order Date" BETWEEN lo AND hi) AS s
  FROM q2)
SELECT fy, fq, b, s, s / NULLIF(b, 0) FROM r WHERE b IS NOT NULL OR s IS NOT NULL ORDER BY fy, fq
