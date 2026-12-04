SELECT region, COUNT(*) AS v FROM customers WHERE customer_id IN ('C3', 'C3') OR COALESCE(region, '') <> 'EAST' GROUP BY region
