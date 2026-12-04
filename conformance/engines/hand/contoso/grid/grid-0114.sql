SELECT Amount, CustomerKey, sum(Amount) FROM Sales GROUP BY Amount, CustomerKey
