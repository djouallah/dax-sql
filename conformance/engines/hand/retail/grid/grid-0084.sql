SELECT customer_id, SUM(amount) AS v
FROM orders
WHERE NOT (order_id = 'O4') OR customer_id = 'C3'
GROUP BY customer_id
