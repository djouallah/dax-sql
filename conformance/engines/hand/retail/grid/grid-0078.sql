SELECT order_id, SUM(amount) AS v FROM orders WHERE amount IN (100,300) GROUP BY order_id
