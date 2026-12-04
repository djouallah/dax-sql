SELECT Amount, sum(Amount) FROM Sales GROUP BY ROLLUP (Amount) ORDER BY Amount IS NULL, Amount
