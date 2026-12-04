SELECT Amount, count(DISTINCT CustomerKey) FROM Sales WHERE ProductKey IS NOT NULL GROUP BY Amount
