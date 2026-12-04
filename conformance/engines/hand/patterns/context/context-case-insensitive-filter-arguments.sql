-- Text comparisons ignore case.
WITH s AS (
  SELECT c.Category AS cat, p.Color, p.Brand, sa.Quantity * sa."Net Price" AS amt
  FROM Sales sa JOIN Product p ON p.ProductKey = sa.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey),
cats AS (SELECT DISTINCT Category FROM Category WHERE lower(Category) IN ('bikes', 'clothing'))
SELECT cats.Category,
  (SELECT sum(amt) FROM s WHERE s.cat = cats.Category),
  (SELECT sum(amt) FROM s WHERE s.cat = cats.Category AND lower(Color) IN ('red', 'black')),
  (SELECT sum(amt) FROM s WHERE s.cat = cats.Category AND lower(Brand) = 'contoso'),
  (SELECT sum(amt) FROM s WHERE s.cat = cats.Category AND lower(Color) = 'silver'),
  (SELECT min(CategoryKey) FROM Category WHERE lower(Category) = 'bikes'),
  lower(cats.Category) = 'bikes'
FROM cats
ORDER BY cats.Category
