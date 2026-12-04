SELECT order_id, SUM(amount) AS v FROM orders WHERE COALESCE(order_id,'') <> 'O1' OR customer_id IS NOT NULL GROUP BY order_id
