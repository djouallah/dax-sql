SELECT COUNT(*) AS v
FROM visits
WHERE COALESCE(visit_id, '') <> 'V2'
