-- by Product under Subcategory = Mountain: Level is Product, the share over the subcategory
WITH dim AS (SELECT Product FROM Product WHERE Subcategory = 'Mountain'),
a AS (SELECT p.Product, SUM(s.Amount) AS amt FROM Sales AS s JOIN Product AS p ON p.ProductKey = s.ProductKey WHERE p.Subcategory = 'Mountain' GROUP BY ALL),
t AS (SELECT SUM(amt) AS amt FROM a)
SELECT d.Product, a.amt, 'Product' AS lvl, a.amt / t.amt AS share
FROM dim AS d LEFT JOIN a USING (Product) CROSS JOIN t ORDER BY lower(d.Product)
