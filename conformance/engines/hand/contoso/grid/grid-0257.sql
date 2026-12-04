SELECT CustomerKey, count(DISTINCT CustomerKey) FROM Sales WHERE CustomerKey = 1 AND CustomerKey = 99 GROUP BY CustomerKey
