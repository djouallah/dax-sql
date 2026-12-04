SELECT customer_id, COUNT(*) AS v
FROM visits
WHERE visit_id = 'V2' OR COALESCE(customer_id, '') <> 'C4'
GROUP BY customer_id
