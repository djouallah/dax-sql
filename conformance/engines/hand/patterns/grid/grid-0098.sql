SELECT "Line Number", SUM(Quantity) AS v FROM Sales GROUP BY "Line Number" HAVING SUM(Quantity * "Net Price") / NULLIF(COUNT(DISTINCT "Order Number"), 0) IS NOT NULL
