SELECT CustomerKey, count(DISTINCT CustomerKey) + max(CASE WHEN CustomerKey IS NULL THEN 1 ELSE 0 END) FROM Sales GROUP BY CustomerKey ORDER BY CustomerKey NULLS FIRST
