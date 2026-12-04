SELECT visit_id, COUNT(*) AS v
FROM visits
WHERE COALESCE(customer_id, '') <> 'C4'
GROUP BY visit_id
