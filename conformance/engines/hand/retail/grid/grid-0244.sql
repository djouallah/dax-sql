SELECT visit_id, COUNT(*) AS v
FROM visits
WHERE customer_id IN ('C4', 'C4')
GROUP BY visit_id
