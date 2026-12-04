SELECT "Line Number", COUNT(DISTINCT CustomerKey) * 2 AS a, COUNT(DISTINCT CustomerKey) + 1 AS b, COUNT(DISTINCT CustomerKey) AS c FROM Sales GROUP BY "Line Number"
