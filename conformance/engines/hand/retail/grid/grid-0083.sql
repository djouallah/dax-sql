SELECT customer_id, SUM(amount) AS v
FROM orders
WHERE amount < 200 AND amount IN (100, 50)
GROUP BY customer_id
