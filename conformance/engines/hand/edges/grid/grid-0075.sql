SELECT "Line Number", COUNT(DISTINCT CustomerKey) + MAX(CASE WHEN CustomerKey IS NULL THEN 1 ELSE 0 END) AS a, COUNT(*) AS b FROM Sales GROUP BY "Line Number"
