SELECT Quantity, COUNT(DISTINCT "Order Number") AS v FROM Sales GROUP BY ROLLUP (Quantity) ORDER BY Quantity IS NULL, Quantity
