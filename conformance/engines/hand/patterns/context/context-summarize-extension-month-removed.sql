-- 2023 year-months with sales: sales; in SUMMARIZE the group's Sales rows stay a filter whatever
-- Date filter is removed (the month's sales twice); in ADDCOLUMNS removing the month leaves the year.
WITH s AS (
  SELECT d.Year, d.Month, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date" WHERE d.Year = 2023),
g AS (SELECT Year, Month, SUM(amt) AS sales FROM s GROUP BY ALL)
SELECT Year, Month, sales, sales, sales, (SELECT SUM(amt) FROM s WHERE s.Year = g.Year)
FROM g ORDER BY Year, Month
