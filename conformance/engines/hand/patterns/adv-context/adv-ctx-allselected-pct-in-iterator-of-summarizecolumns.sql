-- Pct: a category's Red/Black sales over all Red/Black sales (ALLSELECTED keeps the TREATAS
-- filter, drops the category). Best Sub Pct: inside MAXX over subcategories, ALLSELECTED restores
-- the iterator's outer context (the category and colors): the best subcategory's share of its category.
WITH s AS (
  SELECT c.Category AS cat, sc.Subcategory AS sub, sa.Quantity * sa."Net Price" AS amt
  FROM Sales sa JOIN Product p ON p.ProductKey = sa.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE p.Color IN ('Red', 'Black')),
tot AS (SELECT sum(amt) AS t FROM s),
bycat AS (SELECT cat, sum(amt) AS a FROM s GROUP BY cat),
bysub AS (SELECT cat, sub, sum(amt) AS a FROM s GROUP BY cat, sub)
SELECT b.cat, b.a / NULLIF(tot.t, 0), (SELECT max(x.a / NULLIF(b.a, 0)) FROM bysub x WHERE x.cat = b.cat)
FROM bycat b, tot
ORDER BY b.cat
