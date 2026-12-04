SELECT DISTINCT f.order_id, c.region FROM orders f LEFT JOIN customers c ON f.customer_id = c.customer_id WHERE f.amount > 100
