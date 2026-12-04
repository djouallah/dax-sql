SELECT (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON s.ProductKey = p.ProductKey)
