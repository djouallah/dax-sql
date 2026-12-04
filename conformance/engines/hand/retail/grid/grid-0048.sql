SELECT customer_id, COUNT(*) AS v FROM customers WHERE customer_id IN ('C1','C2') OR COALESCE(region,'') <> 'NORTH' GROUP BY customer_id
