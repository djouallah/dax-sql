SELECT CustomerKey, count(DISTINCT CustomerKey) AS v FROM Sales GROUP BY CustomerKey ORDER BY v DESC, CustomerKey
