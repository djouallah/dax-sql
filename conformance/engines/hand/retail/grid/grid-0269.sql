SELECT c.region, SUM(o.amount) AS a, COUNT(DISTINCT c.customer_id) AS b
FROM orders o
JOIN customers c ON o.customer_id = c.customer_id
GROUP BY c.region
