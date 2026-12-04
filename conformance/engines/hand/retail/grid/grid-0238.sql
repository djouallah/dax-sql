SELECT customer_id, COUNT(*) AS v
FROM visits
WHERE visit_id = 'V3'
GROUP BY customer_id
