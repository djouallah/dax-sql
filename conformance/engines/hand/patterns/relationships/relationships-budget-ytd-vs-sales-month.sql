-- 2024 months for Components: budget and sales of the month, and year to date (Jan to the month).
WITH months AS (SELECT DISTINCT YearMonth, "Year", "Month" FROM "Date" WHERE "Year" = 2024),
     bud AS (
  SELECT b.YearMonth, SUM(b.Budget) AS b FROM Budget b JOIN Category c ON c.CategoryKey = b.CategoryKey
  WHERE c.Category = 'Components' GROUP BY ALL),
     sales AS (
  SELECT d.YearMonth, SUM(s.Quantity * s."Net Price") AS amt
  FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"
  JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE c.Category = 'Components' GROUP BY ALL),
     g AS (
  SELECT m.YearMonth, bud.b, sales.amt,
         (SELECT SUM(b2.b) FROM bud b2 JOIN months m2 ON m2.YearMonth = b2.YearMonth WHERE m2."Year" = m."Year" AND m2."Month" <= m."Month") AS bytd,
         (SELECT SUM(s2.amt) FROM sales s2 JOIN months m2 ON m2.YearMonth = s2.YearMonth WHERE m2."Year" = m."Year" AND m2."Month" <= m."Month") AS sytd
  FROM months m LEFT JOIN bud ON bud.YearMonth = m.YearMonth LEFT JOIN sales ON sales.YearMonth = m.YearMonth)
SELECT YearMonth, b, amt, bytd, sytd, sytd / NULLIF(CAST(bytd AS DOUBLE), 0)
FROM g WHERE COALESCE(b, amt, bytd, sytd) IS NOT NULL
ORDER BY YearMonth
