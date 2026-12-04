SELECT Amount, count(DISTINCT CustomerKey) FROM Sales WHERE ProductKey >= 2 AND Qty IN (3, 2) GROUP BY Amount
