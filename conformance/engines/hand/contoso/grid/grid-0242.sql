SELECT CustomerKey, count(DISTINCT CustomerKey) FROM Sales GROUP BY CustomerKey
