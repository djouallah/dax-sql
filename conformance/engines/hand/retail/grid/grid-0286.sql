SELECT c.customer_id, SUM(r.amount) AS v
FROM returns r JOIN customers c ON r.customer_id = c.customer_id
WHERE COALESCE(r.customer_id, '') <> '' AND COALESCE(c.customer_id, '') <> ''
GROUP BY c.customer_id
