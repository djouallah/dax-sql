-- 2024 by category and subcategory with subtotals: subcategory rows filter Subcategory, so the
-- guarded budget is blank there; category subtotals and the grand total keep the budget (the whole
-- year's months are selected).
WITH sales AS (
  SELECT c.Category, sc.Subcategory, SUM(s.Quantity * s."Net Price") AS amt
  FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"
  JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE d."Year" = 2024 GROUP BY ROLLUP (c.Category, sc.Subcategory)),
     ok AS (
  SELECT (SELECT COUNT(*) FROM "Date" WHERE "Year" = 2024) =
         (SELECT COUNT(*) FROM "Date" WHERE YearMonth IN (SELECT YearMonth FROM "Date" WHERE "Year" = 2024)) AS whole),
     bud AS (
  SELECT c.Category, SUM(b.Budget) AS b
  FROM Budget b JOIN Category c ON c.CategoryKey = b.CategoryKey
  WHERE b.YearMonth IN (SELECT YearMonth FROM "Date" WHERE "Year" = 2024)
  GROUP BY ROLLUP (c.Category)),
     cats AS (SELECT Category FROM bud UNION SELECT Category FROM sales WHERE Subcategory IS NULL)
SELECT s.Category, s.Subcategory, false, false, NULL::DECIMAL(18,4), s.amt
FROM sales s WHERE s.Subcategory IS NOT NULL
UNION ALL
SELECT c.Category, NULL, c.Category IS NULL, true,
       CASE WHEN (SELECT whole FROM ok) THEN b.b END, s.amt
FROM cats c LEFT JOIN bud b ON b.Category IS NOT DISTINCT FROM c.Category
LEFT JOIN sales s ON s.Category IS NOT DISTINCT FROM c.Category AND s.Subcategory IS NULL
