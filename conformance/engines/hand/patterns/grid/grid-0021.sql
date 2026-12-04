SELECT Quantity, SUM(Quantity * "Net Price") AS v FROM Sales GROUP BY ROLLUP (Quantity) ORDER BY Quantity IS NULL, Quantity
