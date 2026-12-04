SELECT p.Color, SUM(s.Quantity) AS v
FROM Sales AS s LEFT JOIN Product AS p ON s.ProductKey = p.ProductKey
GROUP BY p.Color
