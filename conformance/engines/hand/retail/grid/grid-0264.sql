SELECT o.order_id, COUNT(DISTINCT c.customer_id) AS v
FROM orders o
LEFT JOIN customers c ON o.customer_id = c.customer_id
GROUP BY o.order_id
