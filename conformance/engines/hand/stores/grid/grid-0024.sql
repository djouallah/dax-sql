SELECT region, COUNT(*) AS v FROM customers WHERE COALESCE(region, '') IN ('EAST', 'WEST') OR COALESCE(region, '') <> '' GROUP BY region
