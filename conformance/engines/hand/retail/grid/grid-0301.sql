SELECT c.region, f.customer_id, COUNT(*) AS v
FROM visits f LEFT JOIN customers c ON f.customer_id = c.customer_id
GROUP BY c.region, f.customer_id
