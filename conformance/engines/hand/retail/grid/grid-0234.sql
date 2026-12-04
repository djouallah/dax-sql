SELECT customer_id, COUNT(*) AS v
FROM visits
WHERE customer_id IN ('C4', 'C3')
GROUP BY customer_id
