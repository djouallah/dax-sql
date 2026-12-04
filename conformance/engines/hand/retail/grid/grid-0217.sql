SELECT customer_id, COUNT(*) AS v
FROM visits
WHERE visit_id = 'V3' OR visit_id = 'V1'
GROUP BY customer_id
