SELECT c.region, COUNT(*) AS a, COUNT(DISTINCT c.customer_id) AS b
FROM visits f LEFT JOIN customers c ON f.customer_id = c.customer_id
GROUP BY c.region
