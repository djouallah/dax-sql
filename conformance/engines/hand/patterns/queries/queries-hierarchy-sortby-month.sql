-- 2023 and 2024 by year and month (name and number), with year subtotals and the grand total:
-- sales, and the budget of the months.
WITH d AS (SELECT * FROM "Date" WHERE Year IN (2023, 2024)),
s AS (SELECT d.Year, d.Month, sum(x.Quantity * x."Net Price") AS sales FROM Sales x JOIN d ON d.Date = x."Order Date" GROUP BY ALL),
b AS (SELECT ym.Year, ym.Month, sum(Budget) AS budget FROM Budget JOIN (SELECT DISTINCT Year, Month, YearMonth FROM d) ym USING (YearMonth) GROUP BY ALL),
mo AS (SELECT DISTINCT Year, "Month Name" AS mn, Month FROM d),
g AS (
  SELECT mo.Year, mo.mn, mo.Month, false AS t1, false AS t2,
    (SELECT sales FROM s WHERE s.Year = mo.Year AND s.Month = mo.Month) AS sales,
    (SELECT budget FROM b WHERE b.Year = mo.Year AND b.Month = mo.Month) AS budget
  FROM mo
  UNION ALL
  SELECT y.Year, NULL, NULL, false, true, (SELECT sum(sales) FROM s WHERE s.Year = y.Year), (SELECT sum(budget) FROM b WHERE b.Year = y.Year)
  FROM (SELECT DISTINCT Year FROM d) y
  UNION ALL
  SELECT NULL, NULL, NULL, true, true, (SELECT sum(sales) FROM s), (SELECT sum(budget) FROM b))
SELECT * FROM g WHERE sales IS NOT NULL OR budget IS NOT NULL
ORDER BY t1 DESC, Year, t2 DESC, Month
