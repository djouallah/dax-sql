-- FILTERS: the filter's colors that the column holds; VALUES: those the category's products have.
-- FILTERS is not blank on Category's blank row either.
WITH f AS (SELECT DISTINCT Color FROM Product WHERE Color IN ('Red', 'Blue', 'Yellow')),
pc AS (SELECT c.Category AS cat, p.ProductKey, p.Color
       FROM Product p JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
       JOIN Category c ON c.CategoryKey = sc.CategoryKey WHERE p.Color IN (SELECT Color FROM f)),
s AS (SELECT pc.cat, sa.Quantity * sa."Net Price" AS amt FROM Sales sa JOIN pc ON pc.ProductKey = sa.ProductKey),
cats AS (SELECT DISTINCT Category AS cat FROM Category UNION ALL SELECT NULL)
SELECT cats.cat, (SELECT sum(amt) FROM s WHERE s.cat = cats.cat), (SELECT nullif(count(*), 0) FROM f),
  (SELECT nullif(count(DISTINCT Color), 0) FROM pc WHERE pc.cat = cats.cat)
FROM cats
