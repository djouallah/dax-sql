SELECT p.Color, COUNT(*) AS v
FROM Sales AS s LEFT JOIN Product AS p ON s.ProductKey = p.ProductKey
WHERE s.Promo IS NOT NULL
GROUP BY p.Color
