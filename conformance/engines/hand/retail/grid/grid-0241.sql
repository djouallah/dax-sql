SELECT visit_id, COUNT(*) AS v
FROM visits
WHERE customer_id = 'C3' OR visit_id IN ('V1', 'V2')
GROUP BY visit_id
