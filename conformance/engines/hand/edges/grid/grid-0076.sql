SELECT "Line Number", ProductKey, SUM(Quantity * "Unit Price") AS v FROM Sales GROUP BY "Line Number", ProductKey
