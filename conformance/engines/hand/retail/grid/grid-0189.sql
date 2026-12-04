SELECT customer_id, SUM(amount) AS v FROM returns WHERE customer_id IS DISTINCT FROM 'C1' GROUP BY customer_id
