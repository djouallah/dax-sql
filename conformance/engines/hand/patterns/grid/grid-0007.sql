SELECT (SUM(Quantity * "Net Price") / NULLIF(COUNT(DISTINCT "Order Number"), 0)) AS v FROM Sales
