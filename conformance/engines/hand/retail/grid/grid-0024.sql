SELECT region, COUNT(*) AS v
FROM customers
WHERE region = 'NORTH' AND region = 'WEST'
GROUP BY region
