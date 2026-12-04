SELECT c.customer_id, o.amount, SUM(o.amount) AS v
FROM orders o
LEFT JOIN customers c ON o.customer_id = c.customer_id
GROUP BY c.customer_id, o.amount
