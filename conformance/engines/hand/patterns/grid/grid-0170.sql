SELECT p.Brand, SUM(s.Quantity * s."Net Price") AS v FROM Sales s JOIN Product p ON s.ProductKey = p.ProductKey WHERE p.Color = 'Blue' GROUP BY p.Brand
