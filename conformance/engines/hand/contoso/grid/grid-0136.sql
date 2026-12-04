SELECT d, avg(Price) FROM (SELECT DISTINCT r.Date AS d, p.ProductKey, p.Price FROM Returns r LEFT JOIN Product p ON r.ProductKey = p.ProductKey) GROUP BY d
