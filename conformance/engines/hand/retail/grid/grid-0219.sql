SELECT customer_id, COUNT(*) AS v
FROM visits
WHERE COALESCE(customer_id, '') <> 'C4'
GROUP BY customer_id
