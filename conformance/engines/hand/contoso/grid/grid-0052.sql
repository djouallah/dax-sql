-- b: the average price of the products the key's sales hold
SELECT p.ProductKey, sum(s.Amount), avg(DISTINCT p.Price) FROM Sales s JOIN Product p ON s.ProductKey = p.ProductKey GROUP BY p.ProductKey
