SELECT region, COUNT(*) AS v FROM customers WHERE customer_id IN ('C1', 'C3') GROUP BY region
