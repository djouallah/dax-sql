SELECT region, COUNT(*) AS v
FROM customers
WHERE region = 'WEST'
GROUP BY region
