SELECT customer_id, COUNT(*) AS v
FROM visits
GROUP BY customer_id
HAVING COUNT(*) > 0
