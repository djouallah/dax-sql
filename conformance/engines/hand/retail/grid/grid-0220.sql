SELECT visit_id, COUNT(*) AS v
FROM visits
GROUP BY visit_id
