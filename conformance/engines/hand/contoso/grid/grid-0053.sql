SELECT p.ProductKey, avg(p.Price), (SELECT sum(s.Amount) FROM Sales s WHERE s.ProductKey = p.ProductKey) FROM Product p GROUP BY p.ProductKey
