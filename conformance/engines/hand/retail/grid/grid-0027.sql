SELECT region, COUNT(*) AS v
FROM customers
GROUP BY region
HAVING COUNT(*) > 0
