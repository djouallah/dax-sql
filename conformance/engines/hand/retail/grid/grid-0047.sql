SELECT customer_id, COUNT(*) AS v FROM customers WHERE COALESCE(region,'') <> 'WEST' AND customer_id IS NOT NULL GROUP BY customer_id
