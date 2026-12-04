SELECT customer_id, COUNT(*) AS v
FROM customers
WHERE region = 'NORTH' AND customer_id IN ('C2', 'C4')
GROUP BY customer_id
