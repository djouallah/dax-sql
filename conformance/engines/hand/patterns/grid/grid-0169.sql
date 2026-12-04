SELECT p.Brand, COUNT(DISTINCT s.CustomerKey) AS v FROM Sales s LEFT JOIN Product p ON s.ProductKey = p.ProductKey GROUP BY p.Brand
