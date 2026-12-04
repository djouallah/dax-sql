SELECT Amount, sum(Amount) FROM Sales GROUP BY Amount HAVING coalesce(sum(Qty), 0) > 0
