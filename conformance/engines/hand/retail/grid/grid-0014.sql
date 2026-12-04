SELECT customer_id, COUNT(*) AS v
FROM customers
WHERE customer_id IN ('C2', 'C1')
GROUP BY customer_id
