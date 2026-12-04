WITH f AS (
  SELECT c.Category, p.Color, s.Amount
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  LEFT JOIN Category c ON c.CategoryKey = p.CategoryKey
), g AS (
  SELECT Category, GROUPING(Category) = 1 AS cat_total, Color, GROUPING(Color) = 1 AS color_total, SUM(Amount) AS sales
  FROM f GROUP BY ROLLUP (Category, Color)
)
SELECT Category, Color, cat_total, color_total, sales FROM g WHERE sales IS NOT NULL
ORDER BY cat_total, Category NULLS FIRST, color_total, Color NULLS FIRST
