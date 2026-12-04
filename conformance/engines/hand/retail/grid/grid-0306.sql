SELECT c.region, COUNT(*) AS v
FROM visits f LEFT JOIN customers c ON f.customer_id = c.customer_id
WHERE COALESCE(f.visit_id, '') <> 'V1'
GROUP BY c.region
