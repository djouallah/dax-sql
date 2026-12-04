SELECT CustomerKey, NULLIF(COUNT(DISTINCT CustomerKey), 0) AS v FROM Sales
WHERE Discount IN (0.1, 0.25)
GROUP BY CustomerKey
