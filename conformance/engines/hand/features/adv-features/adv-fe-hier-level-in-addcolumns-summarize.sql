-- ADDCOLUMNS over SUMMARIZE: each pair's context transition filters Category and Subcategory; the
-- lowest filtered level, Subcategory, is in scope (Power BI: Category is not), so Level is
-- Subcategory and the share is over the Category.
WITH f AS (SELECT p.Category, p.Subcategory, s.Amount FROM Sales AS s JOIN Product AS p ON p.ProductKey = s.ProductKey),
sub AS (SELECT Category, Subcategory, SUM(Amount) AS amt FROM f GROUP BY ALL),
cat AS (SELECT Category, SUM(Amount) AS amt FROM f GROUP BY ALL)
SELECT sub.Category, sub.Subcategory, 'Subcategory' AS lvl, sub.amt / cat.amt AS share, false AS cat_in_scope
FROM sub JOIN cat USING (Category)
ORDER BY lower(sub.Category), lower(sub.Subcategory)
