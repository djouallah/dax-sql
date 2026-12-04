SELECT visit_id, COUNT(*) AS v
FROM visits
GROUP BY visit_id
ORDER BY visit_id NULLS FIRST
