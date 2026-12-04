SELECT c.region, COUNT(*) AS v
FROM visits f JOIN customers c ON f.customer_id = c.customer_id
WHERE COALESCE(c.region, '') <> ''
GROUP BY c.region
