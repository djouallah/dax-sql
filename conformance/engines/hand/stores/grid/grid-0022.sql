SELECT region, COUNT(*) AS v FROM customers WHERE COALESCE(region, '') <> '' GROUP BY region
