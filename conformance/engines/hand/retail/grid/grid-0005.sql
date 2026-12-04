SELECT customer_id, COUNT(*) AS v
FROM customers
WHERE NOT (region = 'NORTH') OR NOT (customer_id = 'C4')
GROUP BY customer_id
