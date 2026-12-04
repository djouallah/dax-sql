SELECT CustomerKey, CAST(sum(Qty) AS DOUBLE) / NULLIF(sum(Qty), 0) FROM Sales GROUP BY CustomerKey
