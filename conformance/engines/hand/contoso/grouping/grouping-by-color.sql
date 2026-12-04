SELECT p.Color, sum(s.Amount) AS s
FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey
GROUP BY p.Color HAVING sum(s.Amount) IS NOT NULL
