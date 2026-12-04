SELECT region, COUNT(*) AS v
FROM customers
GROUP BY ROLLUP (region)
ORDER BY region IS NULL, region
