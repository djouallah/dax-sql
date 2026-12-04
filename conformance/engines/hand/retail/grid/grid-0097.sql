SELECT customer_id, SUM(amount) AS v
FROM orders
WHERE COALESCE(amount, 0) <> 100
GROUP BY customer_id
