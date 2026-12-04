SELECT NULLIF(COUNT(DISTINCT CustomerKey), 0) AS v FROM Sales WHERE "Line Number" >= 1
