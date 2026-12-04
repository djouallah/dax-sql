SELECT order_id, SUM(amount) AS v FROM orders WHERE COALESCE(amount,0) <> 100 AND amount IN (100,300) GROUP BY order_id
