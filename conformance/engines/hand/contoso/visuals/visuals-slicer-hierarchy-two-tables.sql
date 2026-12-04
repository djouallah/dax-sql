-- No measure, columns of two tables: SUMMARIZECOLUMNS cross-joins Category's values (its blank row
-- included: Product -> Category) with Product's names (blank row included: Sales -> Product).
WITH c AS (SELECT Category FROM Category UNION SELECT NULL),
     p AS (SELECT Name FROM Product UNION SELECT NULL)
SELECT c.Category, p.Name FROM c CROSS JOIN p
ORDER BY 1 NULLS FIRST, 2 NULLS FIRST
