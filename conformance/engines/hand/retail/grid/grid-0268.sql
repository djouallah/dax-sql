SELECT c.region, o.customer_id, SUM(o.amount) AS v
FROM orders o
JOIN customers c ON o.customer_id = c.customer_id
GROUP BY c.region, o.customer_id
