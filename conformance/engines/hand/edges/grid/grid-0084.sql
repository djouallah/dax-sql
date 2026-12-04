SELECT Quantity, SUM(Quantity * "Unit Price") AS v FROM Sales GROUP BY ROLLUP (Quantity)
ORDER BY GROUPING(Quantity), Quantity
