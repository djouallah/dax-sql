-- Per name (with Product's blank row): with Sales filtering Customer both ways, the name's customers.
WITH n AS (SELECT DISTINCT Name FROM Product UNION SELECT NULL),
r AS (SELECT p.Name, c.CustomerKey, c.City FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Customer c ON c.CustomerKey = s.CustomerKey)
SELECT n.Name, true, false,
  CASE WHEN (SELECT COUNT(DISTINCT City) FROM r WHERE r.Name = n.Name) = 1
    THEN (SELECT MIN(City) FROM r WHERE r.Name = n.Name) ELSE 'many' END,
  (SELECT NULLIF(COUNT(DISTINCT CustomerKey), 0) FROM r WHERE r.Name = n.Name)
FROM n ORDER BY n.Name NULLS FIRST
