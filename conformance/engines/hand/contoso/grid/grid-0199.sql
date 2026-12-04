SELECT CustomerKey, count(*) * 2, count(*) + 1, count(*) FROM Sales GROUP BY CustomerKey
