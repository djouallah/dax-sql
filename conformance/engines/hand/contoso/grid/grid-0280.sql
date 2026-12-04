SELECT CustomerKey, sum(Amount) AS v FROM Sales WHERE NOT (coalesce(Amount, 0) = 50) OR coalesce(ProductKey, 0) = 2 GROUP BY CustomerKey
