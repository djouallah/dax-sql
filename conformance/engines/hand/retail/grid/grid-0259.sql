SELECT c.customer_id, SUM(o.amount) AS v
FROM orders o
LEFT JOIN customers c ON o.customer_id = c.customer_id
WHERE NOT (COALESCE(c.region, '') = 'WEST')
GROUP BY c.customer_id
