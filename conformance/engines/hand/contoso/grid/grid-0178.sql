SELECT CustomerKey, count(DISTINCT CustomerKey) + max(CASE WHEN CustomerKey IS NULL THEN 1 ELSE 0 END) FROM Sales WHERE coalesce(Amount, 0) <> 200 GROUP BY CustomerKey
