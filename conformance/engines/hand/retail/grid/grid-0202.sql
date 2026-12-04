SELECT customer_id, COUNT(*) AS v
FROM visits
WHERE visit_id IN ('V2', 'V3')
GROUP BY customer_id
