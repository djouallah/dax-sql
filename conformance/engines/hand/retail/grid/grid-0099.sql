SELECT customer_id, SUM(amount) AS v
FROM orders
WHERE amount IN (200, 200)
GROUP BY customer_id
