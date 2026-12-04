SELECT p.Color, COUNT(*) AS v
FROM Sales AS s JOIN Product AS p ON s.ProductKey = p.ProductKey
WHERE p."List Price" = 39.99
GROUP BY p.Color
