SELECT CustomerKey, sum(Amount) FROM Sales GROUP BY CustomerKey HAVING coalesce(sum(Qty), 0) > 0
