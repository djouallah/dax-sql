SELECT COUNT(*) AS v FROM customers WHERE NOT (COALESCE(region, '') = 'EAST')
