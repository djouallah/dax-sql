SELECT CustomerKey, sum(Amount) FROM Sales GROUP BY CustomerKey HAVING sum(Amount) IS NOT NULL
