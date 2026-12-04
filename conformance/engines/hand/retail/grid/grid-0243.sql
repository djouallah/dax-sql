SELECT visit_id, COUNT(*) AS v
FROM visits
WHERE NOT (COALESCE(customer_id, '') = 'C3')
GROUP BY visit_id
