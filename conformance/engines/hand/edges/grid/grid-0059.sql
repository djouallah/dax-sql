SELECT "Line Number", Quantity, COUNT(DISTINCT CustomerKey) + MAX(CASE WHEN CustomerKey IS NULL THEN 1 ELSE 0 END) AS v FROM Sales GROUP BY "Line Number", Quantity
