SELECT "Line Number", CAST(COUNT(DISTINCT ProductKey) AS DOUBLE) / SUM(Quantity * "Unit Cost") AS r FROM Sales GROUP BY "Line Number"
