SELECT customer_id, SUM(amount) AS v
FROM orders
WHERE customer_id IN ('C1', 'C1')
GROUP BY customer_id
