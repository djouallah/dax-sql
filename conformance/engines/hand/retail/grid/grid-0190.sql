SELECT customer_id, SUM(amount) AS v FROM returns WHERE COALESCE(amount, 0) <> 10 AND COALESCE(amount, 0) < 10 GROUP BY customer_id
