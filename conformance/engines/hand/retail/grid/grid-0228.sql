SELECT visit_id, COUNT(*) AS v
FROM visits
GROUP BY visit_id
ORDER BY v DESC, visit_id NULLS FIRST
