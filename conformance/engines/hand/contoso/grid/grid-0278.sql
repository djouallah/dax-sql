SELECT CustomerKey, count(*) AS v FROM Sales WHERE coalesce(CustomerKey, 0) <> 1 GROUP BY CustomerKey
