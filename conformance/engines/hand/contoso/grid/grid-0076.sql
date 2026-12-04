SELECT p.Color, count(*) FROM Sales s JOIN Product p ON s.ProductKey = p.ProductKey WHERE p.Price <> 50 GROUP BY p.Color
