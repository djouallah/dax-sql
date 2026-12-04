SELECT visit_id, COUNT(*) AS v
FROM visits
WHERE visit_id = 'V3' AND customer_id = 'C3'
GROUP BY visit_id
