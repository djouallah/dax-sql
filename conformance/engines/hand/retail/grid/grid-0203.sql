SELECT customer_id, COUNT(*) AS v
FROM visits
WHERE visit_id = 'V3' AND customer_id IS NOT NULL AND customer_id <> ''
GROUP BY customer_id
