SELECT c.customer_id, SUM(o.amount) AS v
FROM orders o
JOIN customers c ON o.customer_id = c.customer_id
WHERE c.region IN ('NORTH', 'NORTH')
GROUP BY c.customer_id
