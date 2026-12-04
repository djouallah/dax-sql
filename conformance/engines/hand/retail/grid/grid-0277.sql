SELECT c.region, COUNT(*) AS a, COUNT(DISTINCT c.customer_id) AS b
FROM returns r
JOIN customers c ON r.customer_id = c.customer_id
GROUP BY c.region
