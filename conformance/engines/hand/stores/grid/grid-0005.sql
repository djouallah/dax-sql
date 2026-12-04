SELECT customer_id, COUNT(*) AS v FROM customers WHERE customer_id <> 'C1' OR customer_id = 'C2' GROUP BY customer_id
