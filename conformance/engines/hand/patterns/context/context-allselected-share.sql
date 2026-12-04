WITH s AS (
  SELECT c.Category AS cat, sum(sa.Quantity * sa."Net Price") AS a
  FROM Sales sa JOIN Product p ON p.ProductKey = sa.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE c.Category IN ('Bikes', 'Clothing', 'Accessories') GROUP BY c.Category)
SELECT cat, a, a / (SELECT sum(a) FROM s) FROM s
