SELECT Quantity, (SUM(Quantity * "Net Price") / NULLIF(COUNT(DISTINCT "Order Number"), 0)) AS v FROM Sales GROUP BY Quantity ORDER BY v DESC NULLS LAST, Quantity
