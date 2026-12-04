-- 2024, per (Year, Month, Category) with both sales and budget
WITH s AS (
  SELECT d.Year, d.Month, c.Category, SUM(s.Quantity * s."Net Price") AS amt
  FROM Sales s JOIN "Date" d ON d.Date = s."Order Date"
  JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE d.Year = 2024 GROUP BY ALL
),
b AS (
  SELECT y.Year, y.Month, c.Category, SUM(b.Budget) AS budget
  FROM Budget b JOIN Category c ON c.CategoryKey = b.CategoryKey
  JOIN (SELECT DISTINCT Year, Month, YearMonth FROM "Date") y ON y.YearMonth = b.YearMonth
  WHERE y.Year = 2024 GROUP BY ALL
)
SELECT s.Year, s.Month, s.Category, s.amt, b.budget FROM s JOIN b ON b.Year = s.Year AND b.Month = s.Month AND b.Category = s.Category
ORDER BY s.Year, s.Month, s.Category
