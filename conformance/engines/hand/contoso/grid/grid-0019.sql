SELECT p.Name, count(*) FROM Sales s JOIN Product p ON s.ProductKey = p.ProductKey GROUP BY p.Name
