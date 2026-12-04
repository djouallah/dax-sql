SELECT region, COUNT(*) AS v FROM customers WHERE customer_id <> 'C3' GROUP BY region
