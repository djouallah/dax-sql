SELECT Amount, ProductKey, sum(Qty) FROM Sales GROUP BY Amount, ProductKey
