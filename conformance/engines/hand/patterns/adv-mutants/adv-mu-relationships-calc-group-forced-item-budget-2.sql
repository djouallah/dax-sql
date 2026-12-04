-- France role (it does not reach Budget). Fiscal Year 2024, Bikes; per calculation item (Time Intelligence), the budget of the months of
-- the item's dates: Current the fiscal year's, PY the dates a year back, YoY their difference, YoY %
-- it over PY, YTD the calendar year to the last date, MAT the year back from the last date. The
-- forced columns are one item's value on every row.
WITH cur AS (SELECT Date FROM "Date" WHERE "Fiscal Year" = 2024),
l AS (SELECT max(Date) AS l FROM cur),
bm AS (SELECT YearMonth, SUM(Budget) AS b FROM Budget WHERE CategoryKey IN (SELECT CategoryKey FROM Category WHERE Category = 'Bikes') GROUP BY ALL),
sets AS (
  SELECT 'Current' AS item, Date FROM cur
  UNION ALL SELECT 'PY', d.Date FROM "Date" d WHERE d.Date IN (SELECT Date - INTERVAL 1 YEAR FROM cur)
  UNION ALL SELECT 'YTD', d.Date FROM "Date" d, l WHERE d.Date BETWEEN make_date(year(l.l), 1, 1) AND l.l
  UNION ALL SELECT 'MAT', d.Date FROM "Date" d, l WHERE d.Date > l.l - INTERVAL 1 YEAR AND d.Date <= l.l
),
v AS (
  SELECT item, (SELECT SUM(b) FROM bm WHERE YearMonth IN (SELECT YearMonth FROM "Date" d JOIN sets x USING (Date) WHERE x.item = i.item)) AS b
  FROM (SELECT DISTINCT item FROM sets) i
),
c AS (SELECT (SELECT b FROM v WHERE item = 'Current') AS cur, (SELECT b FROM v WHERE item = 'PY') AS py),
items AS (
  SELECT 'Current' AS name, 0 AS ord, cur AS b FROM c
  UNION ALL SELECT 'PY', 1, py FROM c
  UNION ALL SELECT 'YoY', 2, CASE WHEN cur IS NOT NULL AND py IS NOT NULL THEN cur - py END FROM c
  UNION ALL SELECT 'YoY %', 3, CASE WHEN cur IS NOT NULL AND py IS NOT NULL THEN CAST(cur - py AS DOUBLE) / NULLIF(py, 0) END FROM c
  UNION ALL SELECT 'YTD', 4, (SELECT b FROM v WHERE item = 'YTD')
  UNION ALL SELECT 'MAT', 5, (SELECT b FROM v WHERE item = 'MAT')
)
SELECT name, ord, b, (SELECT b FROM v WHERE item = 'YTD'), (SELECT b FROM v WHERE item = 'Current')
FROM items WHERE b IS NOT NULL OR (SELECT b FROM v WHERE item = 'YTD') IS NOT NULL OR (SELECT b FROM v WHERE item = 'Current') IS NOT NULL
ORDER BY ord
