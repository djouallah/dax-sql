SELECT CustomerKey, sum(Amount) AS a, count(*) AS b FROM Sales GROUP BY CustomerKey
