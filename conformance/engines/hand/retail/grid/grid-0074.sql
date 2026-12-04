SELECT order_id, SUM(amount) AS v FROM orders GROUP BY order_id ORDER BY order_id NULLS FIRST
