SELECT CustomerKey, count(*), sum(Amount) FROM Sales GROUP BY CustomerKey
