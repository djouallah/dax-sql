SELECT CustomerKey, count(DISTINCT CustomerKey) + max(CASE WHEN CustomerKey IS NULL THEN 1 ELSE 0 END) FROM Sales WHERE ShipDate IS NOT NULL AND coalesce(Amount, 0) <> 1000 GROUP BY CustomerKey
