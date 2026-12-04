SELECT order_id, SUM(amount) AS v
FROM orders
WHERE COALESCE(amount, 0) >= 50 AND COALESCE(amount, 0) <= 100
GROUP BY order_id
