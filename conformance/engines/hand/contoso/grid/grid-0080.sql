SELECT p.Color, count(*) AS a, (SELECT avg(p2.Price) FROM Product p2 WHERE p2.Color = p.Color AND p2.ProductKey IN (SELECT ProductKey FROM Sales)) AS b
FROM Sales s JOIN Product p ON s.ProductKey = p.ProductKey GROUP BY p.Color
