SELECT region, COUNT(*) AS v
FROM customers
WHERE customer_id = 'C3' AND customer_id <> 'C1'
GROUP BY region
