SELECT customer_id, SUM(amount) AS v
FROM orders
WHERE customer_id IN ('C1', 'C2') AND COALESCE(amount, 0) >= 50 AND COALESCE(amount, 0) <= 100
GROUP BY customer_id
