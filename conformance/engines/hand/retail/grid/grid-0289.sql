SELECT r.customer_id, COUNT(DISTINCT c.customer_id) AS v
FROM returns r JOIN customers c ON r.customer_id = c.customer_id
WHERE COALESCE(c.customer_id, '') <> ''
GROUP BY r.customer_id
