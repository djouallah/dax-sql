-- Each day of February 2024 for Bikes: the month's whole budget (many-to-many on YearMonth), that
-- budget spread over the month's days, and the day's sales.
WITH days AS (SELECT * FROM "Date" WHERE YearMonth = 202402),
     bud AS (
  SELECT b.YearMonth, SUM(b.Budget) AS b FROM Budget b JOIN Category c ON c.CategoryKey = b.CategoryKey
  WHERE c.Category = 'Bikes' GROUP BY ALL),
     dim AS (SELECT YearMonth, COUNT(*) AS n FROM "Date" GROUP BY YearMonth),
     sales AS (
  SELECT s."Order Date" AS "Date", SUM(s.Quantity * s."Net Price") AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE c.Category = 'Bikes' GROUP BY ALL)
SELECT d."Date", bud.b, ROUND(CAST(bud.b AS DOUBLE) / dim.n, 4), sales.amt
FROM days d LEFT JOIN bud ON bud.YearMonth = d.YearMonth LEFT JOIN dim ON dim.YearMonth = d.YearMonth
LEFT JOIN sales ON sales."Date" = d."Date"
WHERE bud.b IS NOT NULL OR sales.amt IS NOT NULL
ORDER BY d."Date"
