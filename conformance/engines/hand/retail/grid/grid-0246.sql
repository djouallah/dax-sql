SELECT visit_id, COUNT(*) AS v
FROM visits
WHERE visit_id = 'V1' OR COALESCE(customer_id, '') <> 'C4'
GROUP BY visit_id
