SELECT customer_id, COUNT(*) AS v
FROM visits
WHERE customer_id IS NOT NULL AND customer_id <> '' AND customer_id IN ('C3', 'C4')
GROUP BY customer_id
