SELECT customer_id, COUNT(*) AS v FROM customers WHERE customer_id <> 'C3' GROUP BY customer_id
