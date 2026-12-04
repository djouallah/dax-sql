SELECT Amount, count(*) FROM Sales WHERE OrderDate IN (DATE '2023-02-20', DATE '2023-06-05') GROUP BY Amount
