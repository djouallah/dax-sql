SELECT CustomerKey, CAST(SUM(Quantity) AS DOUBLE) / COUNT(*) AS r FROM Sales GROUP BY CustomerKey
