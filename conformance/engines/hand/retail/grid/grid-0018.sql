SELECT customer_id, COUNT(*) AS v
FROM customers
WHERE region <> 'EAST' OR customer_id <> 'C2'
GROUP BY customer_id
