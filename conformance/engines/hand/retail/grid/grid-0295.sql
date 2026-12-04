SELECT c.region, COUNT(*) AS a, COUNT(DISTINCT c.customer_id) AS b
FROM visits f JOIN customers c ON f.customer_id = c.customer_id
WHERE COALESCE(c.customer_id, '') <> ''
GROUP BY c.region
