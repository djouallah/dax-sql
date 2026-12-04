SELECT c.region, COUNT(*) AS v
FROM visits f JOIN customers c ON f.customer_id = c.customer_id
WHERE COALESCE(c.customer_id, '') <> '' AND COALESCE(c.customer_id, '') <> 'C4'
GROUP BY c.region
