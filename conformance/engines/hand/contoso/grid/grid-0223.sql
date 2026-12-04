SELECT Amount, CAST(count(*) AS DOUBLE) / NULLIF(sum(Qty), 0) FROM Sales GROUP BY Amount
