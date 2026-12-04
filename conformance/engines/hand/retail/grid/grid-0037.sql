SELECT region, COUNT(*) AS v
FROM customers
WHERE customer_id <> 'C3' OR region = 'EAST'
GROUP BY region
