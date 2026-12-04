SELECT CustomerKey, sum(Qty) FROM Sales WHERE ProductKey IS NOT NULL GROUP BY CustomerKey
