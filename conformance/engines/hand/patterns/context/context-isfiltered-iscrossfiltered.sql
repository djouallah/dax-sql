-- Under a category row and the red filter: Category and Color filtered; Product, Subcategory (from
-- Category) and Sales cross-filtered. Category's blank row is a group too.
WITH s AS (
  SELECT c.Category AS cat, sa.Quantity * sa."Net Price" AS amt
  FROM Sales sa JOIN Product p ON p.ProductKey = sa.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey WHERE p.Color = 'Red'),
cats AS (SELECT DISTINCT Category AS cat FROM Category UNION ALL SELECT NULL)
SELECT cats.cat, (SELECT sum(amt) FROM s WHERE s.cat = cats.cat), true, true, true, true, true FROM cats
