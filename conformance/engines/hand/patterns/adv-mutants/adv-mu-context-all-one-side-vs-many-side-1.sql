-- Bikes role: only the Bikes category and what it reaches (its subcategories, their products and
-- sales). Per (Category, Subcategory): sales; ALL(Category) keeps the subcategory (same value);
-- ALL(Subcategory) gives the category's (visible) sales.
WITH s AS (
  SELECT c.Category, sc.Subcategory, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE c.Category = 'Bikes'
),
g AS (SELECT Category, Subcategory, SUM(amt) AS amt FROM s GROUP BY ALL)
SELECT Category, Subcategory, amt, amt, SUM(amt) OVER (PARTITION BY Category)
FROM g ORDER BY Category, Subcategory
