SELECT region, count(*) AS v FROM customers WHERE NOT (coalesce(region, '') = 'EAST') AND region IN ('WEST', 'WEST') GROUP BY region
