SELECT * FROM (SELECT order_id, SUM(amount) AS v FROM orders GROUP BY order_id) s WHERE COALESCE(v,0) > 0
