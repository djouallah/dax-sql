SELECT customer_id, SUM(amount) AS v
FROM orders
WHERE order_id <> 'O2'
GROUP BY customer_id
