-- only the sales of a blank customer (none: every customer key matches) are visible; through the
-- sales both ways, the products of those sales: none
WITH s AS (SELECT * FROM Sales WHERE CustomerKey NOT IN (SELECT CustomerKey FROM Customer))
SELECT p.ProductKey, p.Product, count(*), SUM(s.Quantity)
FROM s JOIN Product p ON p.ProductKey = s.ProductKey
GROUP BY ALL ORDER BY p.ProductKey
