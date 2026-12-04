-- The average price over all sales; the prices with sales.
SELECT (SELECT avg(Price) FROM Product) / (SELECT sum(Amount) FROM Sales),
  (SELECT count(*) FROM (SELECT p.Price FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Price HAVING sum(s.Amount) > 0))
