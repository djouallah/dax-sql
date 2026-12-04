-- per Quantity, ordered by Quantity (blank first); v = [Total Cost]
SELECT s.Quantity, SUM(s.Quantity * s."Unit Cost") AS v
FROM Sales AS s
GROUP BY s.Quantity
ORDER BY s.Quantity ASC NULLS FIRST
