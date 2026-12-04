SELECT c.customer_id, SUM(r.amount) AS v
FROM returns r
JOIN customers c ON r.customer_id = c.customer_id
WHERE NOT (COALESCE(c.region, '') = 'WEST')
GROUP BY c.customer_id
