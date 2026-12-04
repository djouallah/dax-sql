SELECT visit_id, COUNT(*) AS v
FROM visits
WHERE COALESCE(visit_id, '') <> 'V1'
GROUP BY visit_id
