SELECT "Line Number", COUNT(DISTINCT CustomerKey) AS v FROM Sales GROUP BY "Line Number" HAVING SUM(Quantity * "Unit Cost") > 0
