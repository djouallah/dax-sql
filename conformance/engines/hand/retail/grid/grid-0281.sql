SELECT c.customer_id, COUNT(*) AS v
FROM returns r JOIN customers c ON r.customer_id = c.customer_id
WHERE COALESCE(r.amount, 0) <> 10 AND COALESCE(c.customer_id, '') <> ''
GROUP BY c.customer_id
