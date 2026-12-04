SELECT region, COUNT(*) AS v
FROM customers
WHERE NOT (region = 'WEST')
GROUP BY region
