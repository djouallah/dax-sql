SELECT customer_id, order_id, SUM(amount) AS v
FROM orders
GROUP BY customer_id, order_id
