SELECT region, COUNT(*) AS v FROM customers WHERE NOT (customer_id = 'C3') OR COALESCE(region, '') IN ('EAST', 'WEST') GROUP BY region
