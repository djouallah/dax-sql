SELECT customer_id, SUM(amount) AS v FROM returns GROUP BY ROLLUP (customer_id) ORDER BY customer_id IS NULL, customer_id
