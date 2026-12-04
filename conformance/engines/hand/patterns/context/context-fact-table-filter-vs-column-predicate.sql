-- A column predicate and FILTER(Sales) keep the category; FILTER(ALL(Sales)) removes it: the total
-- on every row, Category's blank row included.
WITH s AS (
  SELECT c.Category AS cat, sa.Quantity * sa."Net Price" AS amt
  FROM Sales sa JOIN Product p ON p.ProductKey = sa.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE sa.Quantity >= 3),
cats AS (SELECT DISTINCT Category AS cat FROM Category UNION ALL SELECT NULL)
SELECT cats.cat, (SELECT sum(amt) FROM s WHERE s.cat = cats.cat), (SELECT sum(amt) FROM s WHERE s.cat = cats.cat), (SELECT sum(amt) FROM s)
FROM cats
