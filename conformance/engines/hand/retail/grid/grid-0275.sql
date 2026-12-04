SELECT c.customer_id, r.customer_id, COUNT(*) AS v
FROM returns r
JOIN customers c ON r.customer_id = c.customer_id
GROUP BY c.customer_id, r.customer_id
