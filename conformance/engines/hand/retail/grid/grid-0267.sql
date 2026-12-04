SELECT c.region, SUM(o.amount) AS v
FROM orders o
JOIN customers c ON o.customer_id = c.customer_id
WHERE NOT (COALESCE(o.customer_id, '') = 'C2')
GROUP BY c.region
