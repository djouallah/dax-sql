WITH f AS (
  SELECT c.Category, p.Color, s.Amount
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  LEFT JOIN Category c ON c.CategoryKey = p.CategoryKey
), g AS (
  SELECT Category, Color, GROUPING(Category) = 1 AS total, SUM(Amount) AS sales
  FROM f GROUP BY GROUPING SETS ((Category, Color), ())
)
SELECT Category, Color, total, sales FROM g WHERE sales IS NOT NULL
ORDER BY total, Category NULLS FIRST, Color NULLS FIRST
