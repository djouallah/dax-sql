SELECT CustomerKey, v FROM (SELECT CustomerKey, count(*) AS v, 0 AS t FROM Sales GROUP BY CustomerKey UNION ALL SELECT NULL, count(*), 1 FROM Sales) WHERE v > 0 ORDER BY t, CustomerKey NULLS FIRST
