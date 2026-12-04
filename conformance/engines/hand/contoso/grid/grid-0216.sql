SELECT Amount, count(*) FROM Sales GROUP BY Amount HAVING count(DISTINCT CustomerKey) > 0
