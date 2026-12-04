-- Products of the picked colors (Red, Blue, Green): sales and product count by category.
WITH pk AS (SELECT * FROM (VALUES ('Red'), ('Blue'), ('Green')) t(Color)),
pp AS (SELECT * FROM Product WHERE Color IN (SELECT Color FROM pk)),
g AS (SELECT c.Category,
        (SELECT sum(s.Amount) FROM Sales s JOIN pp ON pp.ProductKey = s.ProductKey WHERE pp.CategoryKey = c.CategoryKey) AS sales,
        (SELECT nullif(count(*), 0) FROM pp WHERE pp.CategoryKey = c.CategoryKey) AS n FROM Category c)
SELECT * FROM g WHERE sales IS NOT NULL OR n IS NOT NULL ORDER BY Category
