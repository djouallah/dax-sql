-- Each product color's sales, then the total (ISSUBTOTAL true).
WITH c AS (SELECT p.Color, sum(s.Amount) AS sales FROM Product p LEFT JOIN Sales s ON s.ProductKey = p.ProductKey GROUP BY p.Color)
SELECT Color, sales, false AS is_total FROM c
UNION ALL
SELECT NULL, (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey), true
ORDER BY is_total, Color
