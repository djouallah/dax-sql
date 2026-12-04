SELECT Amount, sum(Amount), count(DISTINCT CustomerKey) FROM Sales GROUP BY Amount
