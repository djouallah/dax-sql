SELECT COUNT(*) AS v
FROM visits
WHERE COALESCE(customer_id, '') <> 'C4'
