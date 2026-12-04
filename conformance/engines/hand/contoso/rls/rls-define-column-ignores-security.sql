-- The role keeps red products; RELATEDTABLE(Sales) in the query column sees only their sales.
WITH s AS (SELECT s.* FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey AND p.Color = 'Red')
SELECT max(n) AS mx
FROM (SELECT c.CustomerKey, (SELECT count(*) FROM s WHERE s.CustomerKey = c.CustomerKey) AS n FROM Customer c) t
