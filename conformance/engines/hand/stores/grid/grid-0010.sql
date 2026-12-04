SELECT customer_id, COUNT(*) AS v FROM customers GROUP BY customer_id ORDER BY v DESC, customer_id NULLS FIRST
