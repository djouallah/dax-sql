SELECT region, count(*) AS v FROM customers WHERE NOT (coalesce(region, '') = 'EAST') GROUP BY region
