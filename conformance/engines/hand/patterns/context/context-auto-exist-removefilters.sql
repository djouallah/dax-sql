-- Auto-exist: the color and subcategory filters become the Product (color, subcategory) pairs that
-- exist; removing the color leaves the subcategories of those pairs.
WITH pairs AS (SELECT DISTINCT Color, SubcategoryKey FROM Product WHERE Color = 'Red' AND SubcategoryKey IN (1, 7)),
brands AS (SELECT DISTINCT Brand FROM Product p JOIN pairs USING (Color, SubcategoryKey)),
s AS (SELECT p.Brand, p.Color, p.SubcategoryKey, sa.Quantity * sa."Net Price" AS amt FROM Sales sa JOIN Product p ON p.ProductKey = sa.ProductKey)
SELECT * FROM (
  SELECT b.Brand,
    (SELECT sum(amt) FROM s WHERE s.Brand = b.Brand AND (s.Color, s.SubcategoryKey) IN (SELECT (Color, SubcategoryKey) FROM pairs)) AS a,
    (SELECT sum(amt) FROM s WHERE s.Brand = b.Brand AND s.SubcategoryKey IN (SELECT SubcategoryKey FROM pairs)) AS r
  FROM brands b)
WHERE a IS NOT NULL OR r IS NOT NULL
