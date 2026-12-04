SELECT CustomerKey, COUNT(DISTINCT CustomerKey) + MAX(CASE WHEN CustomerKey IS NULL THEN 1 ELSE 0 END) AS v FROM Sales WHERE "Loyalty Points" = 68 GROUP BY CustomerKey
