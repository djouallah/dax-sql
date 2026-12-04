SELECT visit_id, COUNT(*) AS v
FROM visits
WHERE customer_id IS NOT NULL
GROUP BY visit_id
