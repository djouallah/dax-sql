SELECT p.Price, sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Color = 'Red' GROUP BY p.Price
