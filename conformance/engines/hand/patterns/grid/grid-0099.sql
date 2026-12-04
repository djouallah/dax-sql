SELECT "Line Number", SUM(Quantity * "Net Price") / COUNT(DISTINCT "Order Number") AS v FROM Sales GROUP BY "Line Number" ORDER BY "Line Number"
