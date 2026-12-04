SELECT "Line Number", SUM(Quantity * "Unit Price") AS v FROM Sales GROUP BY "Line Number"
