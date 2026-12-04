SELECT region, COUNT(*) AS v FROM customers WHERE COALESCE(region, '') <> '' AND COALESCE(region, '') IN ('WEST', 'EAST') GROUP BY region
