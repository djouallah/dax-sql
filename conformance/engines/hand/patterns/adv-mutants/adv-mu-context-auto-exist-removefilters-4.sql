-- the filters on Color and SubcategoryKey are one filter of their existing pairs (auto-exist);
-- removing the color keeps the subcategory keys that have a red product
WITH p AS (SELECT * FROM Product WHERE SubcategoryKey IN (SELECT SubcategoryKey FROM Subcategory JOIN Category USING (CategoryKey) WHERE Category = 'Bikes')),
pairs AS (SELECT DISTINCT Color, SubcategoryKey FROM p WHERE Color = 'Red' AND SubcategoryKey IN (1, 7)),
s AS (SELECT p.Brand, p.Color, p.SubcategoryKey, s.Quantity * s."Net Price" AS amt FROM Sales s JOIN p ON p.ProductKey = s.ProductKey),
b AS (SELECT DISTINCT Brand FROM p WHERE Color = 'Red' AND SubcategoryKey IN (1, 7)),
m AS (
  SELECT b.Brand,
    (SELECT SUM(amt) FROM s WHERE s.Brand = b.Brand AND (Color, SubcategoryKey) IN (SELECT (Color, SubcategoryKey) FROM pairs)) AS a,
    (SELECT SUM(amt) FROM s WHERE s.Brand = b.Brand AND SubcategoryKey IN (SELECT SubcategoryKey FROM pairs)) AS c
  FROM b
)
SELECT * FROM m WHERE a IS NOT NULL OR c IS NOT NULL
