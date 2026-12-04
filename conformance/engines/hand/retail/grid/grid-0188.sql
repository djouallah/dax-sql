SELECT customer_id, SUM(amount) AS a, COUNT(*) AS b FROM returns GROUP BY customer_id
