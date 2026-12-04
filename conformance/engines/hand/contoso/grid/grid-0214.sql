SELECT Amount, count(DISTINCT CustomerKey) FROM Sales WHERE (Amount >= 20 AND Amount <= 20) OR ProductKey IS NOT NULL GROUP BY Amount
