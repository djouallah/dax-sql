SELECT c.region, COALESCE(COUNT(*), 0) FROM visits f LEFT JOIN customers c ON f.customer_id = c.customer_id GROUP BY c.region
