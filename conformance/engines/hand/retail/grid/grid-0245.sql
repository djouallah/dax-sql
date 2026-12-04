SELECT visit_id, COUNT(*) AS v
FROM visits
WHERE NOT (COALESCE(customer_id, '') = 'C4') AND visit_id = 'V1'
GROUP BY visit_id
