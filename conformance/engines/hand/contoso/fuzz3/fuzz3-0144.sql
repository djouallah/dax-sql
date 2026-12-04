-- No CALCULATE: per customer (blank row included), VALUES(Product[Name]) (blank row included) twice.
WITH c AS (SELECT Customer FROM Customer UNION ALL SELECT NULL),
n AS (SELECT 2 * (count(DISTINCT Name) + 1) AS m0 FROM Product)
SELECT c.Customer, n.m0 FROM c, n ORDER BY m0 DESC, Customer ASC NULLS FIRST LIMIT 5
