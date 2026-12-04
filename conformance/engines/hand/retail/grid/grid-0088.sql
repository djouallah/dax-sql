SELECT customer_id, SUM(amount) AS v
FROM orders
GROUP BY customer_id
ORDER BY customer_id NULLS FIRST
