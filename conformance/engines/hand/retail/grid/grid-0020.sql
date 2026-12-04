SELECT customer_id, COUNT(*) AS v
FROM customers
GROUP BY ROLLUP (customer_id)
ORDER BY customer_id IS NULL, customer_id
