SELECT c.region, COUNT(*) AS v
FROM visits f JOIN customers c ON f.customer_id = c.customer_id
WHERE c.region IN ('WEST', 'EAST')
GROUP BY c.region
