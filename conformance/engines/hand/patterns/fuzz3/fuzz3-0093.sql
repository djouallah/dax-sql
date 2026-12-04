-- No row: m0 counts quarters only when distinct currencies pass 100 (there are far fewer), and
-- m1 is blank with no single customer in the filter (nothing groups by customer), so every row
-- has all its measures blank.
WITH m0 AS (SELECT (SELECT count(DISTINCT Currency) FROM Currency) > 100 AS b)
SELECT p.Brand, sc.Subcategory, p.Product, NULL::BIGINT, NULL::DOUBLE
FROM Product p JOIN Subcategory sc USING (SubcategoryKey), m0 WHERE m0.b
