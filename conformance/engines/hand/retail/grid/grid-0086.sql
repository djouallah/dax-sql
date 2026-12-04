SELECT customer_id, SUM(amount) AS v
FROM orders
GROUP BY customer_id
HAVING SUM(amount) > 0
