SELECT p.Color, sum(s.Amount) AS s, 1 AS i
FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
WHERE p.Color IN ('Red', 'Black')
GROUP BY p.Color HAVING sum(s.Amount) IS NOT NULL
