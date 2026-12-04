-- DAX: a blank CustomerKey compares as 0, so <> 1 keeps it
SELECT CustomerKey, SUM(Quantity * "Unit Price") AS v FROM Sales
WHERE COALESCE(CustomerKey, 0) <> 1 AND CAST("Ship Date" AS DATE) = DATE '2023-09-21'
GROUP BY CustomerKey
