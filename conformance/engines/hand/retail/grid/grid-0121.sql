SELECT customer_id, SUM(amount) AS v FROM returns GROUP BY customer_id ORDER BY customer_id
