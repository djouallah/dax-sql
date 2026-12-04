SELECT customer_id, SUM(amount) AS v
FROM orders
GROUP BY customer_id
ORDER BY v DESC NULLS LAST, customer_id NULLS FIRST
