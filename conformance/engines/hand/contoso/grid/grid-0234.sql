SELECT Amount, sum(Amount) FROM Sales WHERE CustomerKey <> 1 GROUP BY Amount
