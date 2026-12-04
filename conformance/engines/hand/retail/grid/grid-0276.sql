SELECT COUNT(*) AS v
FROM returns r
JOIN customers c ON r.customer_id = c.customer_id
