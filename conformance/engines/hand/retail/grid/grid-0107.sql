SELECT customer_id, SUM(amount) AS v
FROM orders
WHERE COALESCE(amount, 0) < 50 OR order_id = 'O2'
GROUP BY customer_id
