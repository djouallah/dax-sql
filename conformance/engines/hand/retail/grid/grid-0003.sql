SELECT customer_id, COUNT(*) AS v
FROM customers
WHERE region IS NOT NULL
GROUP BY customer_id
