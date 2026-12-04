SELECT CustomerKey, sum(Amount), sum(Qty) FROM Sales GROUP BY CustomerKey
