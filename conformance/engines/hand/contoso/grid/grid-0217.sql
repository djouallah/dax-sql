SELECT Amount, count(DISTINCT CustomerKey) FROM Sales GROUP BY Amount
