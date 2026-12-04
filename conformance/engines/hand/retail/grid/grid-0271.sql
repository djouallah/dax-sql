SELECT o.customer_id, COUNT(DISTINCT c.customer_id) AS v
FROM orders o
JOIN customers c ON o.customer_id = c.customer_id
GROUP BY o.customer_id
