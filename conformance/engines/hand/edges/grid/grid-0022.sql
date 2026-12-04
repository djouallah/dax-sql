SELECT CustomerKey, COUNT(*) AS v FROM Sales
WHERE CAST("Order Date" AS DATE) >= DATE '2023-11-07'
GROUP BY CustomerKey
