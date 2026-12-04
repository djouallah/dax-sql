-- Inner filter wins (Bikes), inner KEEPFILTERS intersects (Bikes), two filters intersect (Bikes),
-- disjoint filters give blank.
WITH s AS (
  SELECT cat.Category, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category cat ON cat.CategoryKey = sc.CategoryKey)
SELECT
  (SELECT SUM(amt) FROM s WHERE Category = 'Bikes'),
  (SELECT SUM(amt) FROM s WHERE Category = 'Bikes' AND Category IN ('Bikes', 'Clothing')),
  (SELECT SUM(amt) FROM s WHERE Category = 'Bikes' AND Category IN ('Bikes', 'Clothing')),
  (SELECT SUM(amt) FROM s WHERE Category = 'Bikes' AND Category = 'Clothing')
