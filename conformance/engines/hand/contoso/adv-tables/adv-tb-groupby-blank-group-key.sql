-- Product names (Product has its blank row) by their returned quantity; blank is a group.
WITH names AS (SELECT DISTINCT Name FROM Product UNION SELECT NULL),
     r AS (SELECT p.Name, sum(x.ReturnQty) AS r FROM Returns x JOIN Product p ON p.ProductKey = x.ProductKey GROUP BY p.Name)
SELECT r.r, count(*)
FROM names n LEFT JOIN r ON r.Name = n.Name
GROUP BY r.r
ORDER BY r.r NULLS FIRST
