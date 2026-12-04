SELECT region, count(*) AS v FROM customers WHERE customer_id IN ('C1', 'C2') OR coalesce(region, '') = 'EAST' GROUP BY region
