SELECT "Line Number", a * 2, COALESCE(a, 0) + 1, COALESCE(a, 0)
FROM (SELECT "Line Number", SUM(Quantity * "Unit Price") AS a FROM Sales GROUP BY "Line Number")
