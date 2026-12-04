SELECT customer_id, COUNT(*) AS v
FROM visits
WHERE COALESCE(customer_id, '') <> 'C3' OR COALESCE(visit_id, '') <> 'V1'
GROUP BY customer_id
