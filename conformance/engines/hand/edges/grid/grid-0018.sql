SELECT CustomerKey, NULLIF(COUNT(DISTINCT CustomerKey), 0) AS v FROM Sales GROUP BY CustomerKey
