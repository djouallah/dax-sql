SELECT visit_id, COUNT(*) AS v
FROM visits
WHERE customer_id = 'C4' OR (visit_id IS NOT NULL AND visit_id <> '')
GROUP BY visit_id
