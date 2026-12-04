SELECT region, COUNT(*) AS v
FROM customers
WHERE region IN ('EAST', 'EAST')
GROUP BY region
