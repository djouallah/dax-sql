SELECT CustomerKey, SUM(Quantity) AS v FROM Sales GROUP BY CustomerKey ORDER BY CustomerKey NULLS FIRST
