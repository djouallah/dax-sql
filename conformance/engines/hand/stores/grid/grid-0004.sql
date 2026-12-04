SELECT customer_id, COUNT(*) AS v FROM customers WHERE COALESCE(region, '') = 'WEST' AND customer_id = 'C3' GROUP BY customer_id
