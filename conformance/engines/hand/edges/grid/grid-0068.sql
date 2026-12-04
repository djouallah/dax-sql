SELECT "Line Number", NULLIF(COUNT(DISTINCT CustomerKey), 0) AS v FROM Sales GROUP BY "Line Number"
