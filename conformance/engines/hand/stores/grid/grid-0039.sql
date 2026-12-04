SELECT region, COUNT(*) AS v FROM customers WHERE COALESCE(region, '') = 'EAST' AND customer_id = 'C2' GROUP BY region
