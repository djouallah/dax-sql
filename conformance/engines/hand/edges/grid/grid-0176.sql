-- the blank Product row's key is blank (0), below 8
SELECT p.Color, SUM(s.Quantity * s."Unit Cost") AS v
FROM Sales AS s JOIN Product AS p ON s.ProductKey = p.ProductKey
WHERE p.ProductKey >= 8
GROUP BY p.Color
