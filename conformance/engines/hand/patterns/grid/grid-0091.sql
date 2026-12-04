SELECT "Line Number", SUM(Quantity * "Net Price") AS v FROM Sales GROUP BY "Line Number"
