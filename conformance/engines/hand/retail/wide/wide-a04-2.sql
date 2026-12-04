SELECT c.region, SUM(f.amount), 1 FROM returns f LEFT JOIN customers c ON f.customer_id = c.customer_id WHERE COALESCE(c.region, '') <> 'EAST' GROUP BY c.region
