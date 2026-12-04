SELECT Amount, CAST(sum(Qty) AS DOUBLE) / nullif(count(DISTINCT CustomerKey), 0) FROM Sales GROUP BY Amount
