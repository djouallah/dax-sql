SELECT order_id, SUM(amount) AS v FROM orders WHERE customer_id IN ('C1','C3') GROUP BY order_id
