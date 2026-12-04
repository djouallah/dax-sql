SELECT customer_id, COUNT(*) AS v
FROM visits
WHERE visit_id IS NOT NULL AND visit_id <> ''
GROUP BY customer_id
