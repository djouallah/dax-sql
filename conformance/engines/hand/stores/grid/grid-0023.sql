SELECT region, COUNT(*) AS v FROM customers WHERE COALESCE(region, '') <> '' AND COALESCE(region, '') = '' GROUP BY region
