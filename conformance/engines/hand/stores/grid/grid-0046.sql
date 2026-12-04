SELECT region, count(*) AS v FROM customers WHERE customer_id IS NOT NULL AND customer_id <> '' GROUP BY region
