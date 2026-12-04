SELECT visit_id, COUNT(*) AS v
FROM visits
WHERE customer_id IS NOT NULL AND customer_id <> '' AND visit_id IN ('V1')
GROUP BY visit_id
