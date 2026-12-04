-- The colors of the category's 2024 sales lines, ordered.
WITH s AS (
  SELECT c.Category AS cat, p.Color, sa.Quantity * sa."Net Price" AS amt
  FROM Sales sa JOIN "Date" d ON d.Date = sa."Order Date"
  JOIN Product p ON p.ProductKey = sa.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE d.Year = 2024)
SELECT cat, sum(amt), string_agg(DISTINCT Color, ', ' ORDER BY Color) FROM s GROUP BY cat
