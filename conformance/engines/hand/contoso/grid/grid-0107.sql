-- b: the products the name's returns hold
SELECT p.Name, sum(r.ReturnQty), count(DISTINCT p.ProductKey)
FROM Returns r LEFT JOIN Product p ON r.ProductKey = p.ProductKey GROUP BY p.Name
