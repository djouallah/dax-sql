SELECT c.customer_id, COUNT(*) AS v
FROM returns r
JOIN customers c ON r.customer_id = c.customer_id
WHERE r.customer_id = 'C4'
GROUP BY c.customer_id
