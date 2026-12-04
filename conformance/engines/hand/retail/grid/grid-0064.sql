SELECT amount, SUM(amount) AS v FROM orders WHERE COALESCE(order_id,'') <> 'O3' GROUP BY amount
