SELECT region, COUNT(*) AS v FROM customers WHERE customer_id IS NOT NULL AND customer_id <> '' GROUP BY region
