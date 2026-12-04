-- Sales and returns by product name; names with neither removed.
WITH a AS (SELECT ProductKey, sum(Amount) AS s FROM Sales GROUP BY ALL),
r AS (SELECT ProductKey, sum(ReturnQty) AS r FROM Returns GROUP BY ALL)
SELECT p.Name, sum(a.s), sum(r.r) FROM Product p LEFT JOIN a USING (ProductKey) LEFT JOIN r USING (ProductKey)
GROUP BY p.Name HAVING sum(a.s) IS NOT NULL OR sum(r.r) IS NOT NULL ORDER BY p.Name
