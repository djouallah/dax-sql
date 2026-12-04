SELECT p.Color, sum(s.Qty) FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Color
