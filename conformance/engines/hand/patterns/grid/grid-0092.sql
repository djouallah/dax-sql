SELECT "Line Number", COUNT(DISTINCT CustomerKey) AS a, SUM(Quantity * "Unit Cost") AS b FROM Sales GROUP BY "Line Number"
