SELECT customer_id, COUNT(*) AS v FROM customers WHERE customer_id IS NOT NULL GROUP BY customer_id
