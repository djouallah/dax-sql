SELECT Amount, sum(Qty) FROM Sales WHERE OrderDate IN (DATE '2023-02-10', DATE '2024-01-10') AND Qty = 3 GROUP BY Amount
