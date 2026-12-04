SELECT customer_id, SUM(amount) AS v
FROM orders
WHERE order_id IN ('O4', 'O1')
GROUP BY customer_id
