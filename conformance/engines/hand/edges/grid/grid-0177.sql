SELECT p.Color, NULLIF(COUNT(DISTINCT s.CustomerKey), 0) AS v
FROM Sales AS s LEFT JOIN Product AS p ON s.ProductKey = p.ProductKey
WHERE s."Line Number" IS NOT NULL
GROUP BY p.Color
