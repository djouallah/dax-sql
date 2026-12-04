SELECT c.customer_id, SUM(o.amount) AS a, COUNT(DISTINCT c.customer_id) AS b
FROM orders o
LEFT JOIN customers c ON o.customer_id = c.customer_id
GROUP BY c.customer_id
