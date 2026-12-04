-- Bikes role: per (Year, Category) with sales, the sales and the budget (its months' budget)
WITH s AS (
  SELECT d.Year, c.Category, SUM(s.Quantity * s."Net Price") AS amt
  FROM Sales s JOIN "Date" d ON d.Date = s."Order Date"
  JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE c.Category = 'Bikes' GROUP BY ALL
),
b AS (
  SELECT y.Year, c.Category, SUM(b.Budget) AS budget
  FROM Budget b JOIN Category c ON c.CategoryKey = b.CategoryKey
  JOIN (SELECT DISTINCT Year, YearMonth FROM "Date") y ON y.YearMonth = b.YearMonth
  WHERE c.Category = 'Bikes' GROUP BY ALL
)
SELECT s.Year, s.Category, s.amt, b.budget FROM s LEFT JOIN b ON b.Year = s.Year AND b.Category = s.Category
ORDER BY s.Year, s.Category
