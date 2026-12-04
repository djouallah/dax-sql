SELECT CustomerKey, sum(Qty) * 2, sum(Qty) + 1, sum(Qty) FROM Sales GROUP BY CustomerKey
