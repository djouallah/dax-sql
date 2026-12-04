SELECT CustomerKey, COUNT(DISTINCT CustomerKey) + MAX(CASE WHEN CustomerKey IS NULL THEN 1 ELSE 0 END) AS a, SUM(Quantity) AS b
FROM Sales GROUP BY CustomerKey
