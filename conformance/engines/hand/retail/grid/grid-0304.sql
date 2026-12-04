SELECT f.visit_id, COUNT(DISTINCT c.customer_id) AS v
FROM visits f LEFT JOIN customers c ON f.customer_id = c.customer_id
GROUP BY f.visit_id
