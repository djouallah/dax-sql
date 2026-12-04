SELECT customer_id, COUNT(*) AS v
FROM visits
WHERE COALESCE(customer_id, '') <> 'C3'
GROUP BY customer_id
