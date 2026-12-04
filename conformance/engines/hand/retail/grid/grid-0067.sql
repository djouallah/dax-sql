SELECT order_id, amount, SUM(amount) AS v FROM orders GROUP BY order_id, amount
