SELECT "Line Number", COUNT(DISTINCT CustomerKey) AS v FROM Sales GROUP BY "Line Number" ORDER BY v DESC, "Line Number"
