SELECT order_id, SUM(amount) AS v
FROM orders
WHERE order_id <> 'O3'
GROUP BY order_id
