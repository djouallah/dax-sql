SELECT CustomerKey, sa * 2 AS a, COALESCE(sa, 0) + 1 AS b, COALESCE(sa, 0) AS c
FROM (SELECT CustomerKey, SUM(Quantity * "Unit Price") AS sa FROM Sales GROUP BY CustomerKey)
