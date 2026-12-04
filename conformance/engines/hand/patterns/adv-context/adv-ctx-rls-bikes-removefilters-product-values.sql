-- Role Bikes: Category = Bikes reaches Subcategory, Product and Sales; REMOVEFILTERS does not lift it.
WITH p AS (SELECT p.* FROM Product p JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category c ON c.CategoryKey = sc.CategoryKey WHERE c.Category = 'Bikes'),
s AS (SELECT Quantity * "Net Price" AS a FROM Sales WHERE ProductKey IN (SELECT ProductKey FROM p))
SELECT (SELECT sum(a) FROM s), (SELECT count(DISTINCT ProductKey) FROM p), NULL::DOUBLE, (SELECT sum(a) FROM s)
