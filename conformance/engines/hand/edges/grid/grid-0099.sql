-- per Quantity: v = COUNTROWS(Sales)
SELECT s.Quantity, COUNT(*) AS v
FROM Sales AS s
GROUP BY s.Quantity
