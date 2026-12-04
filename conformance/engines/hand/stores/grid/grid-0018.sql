SELECT customer_id, COUNT(*) AS v FROM customers WHERE COALESCE(region, '') = 'EAST' OR customer_id <> 'C3' GROUP BY customer_id
