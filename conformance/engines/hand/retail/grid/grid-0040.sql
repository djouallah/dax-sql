SELECT customer_id, COUNT(*) AS v
FROM customers
WHERE region = 'NORTH'
GROUP BY customer_id
