SELECT order_id, SUM(amount) AS v FROM orders GROUP BY order_id ORDER BY v DESC NULLS LAST, order_id NULLS FIRST
