SELECT customer_id, SUM(amount) AS v
FROM orders
WHERE COALESCE(customer_id, '') <> 'C2'
GROUP BY customer_id
