SELECT c.customer_id, COUNT(*) AS a, COUNT(DISTINCT c.customer_id) AS b
FROM returns r JOIN customers c ON r.customer_id = c.customer_id
WHERE COALESCE(c.customer_id, '') <> ''
GROUP BY c.customer_id
