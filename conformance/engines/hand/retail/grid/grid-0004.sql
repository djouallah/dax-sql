SELECT customer_id, COUNT(*) AS v
FROM customers
WHERE NOT (region = 'NORTH') AND customer_id = 'C3'
GROUP BY customer_id
