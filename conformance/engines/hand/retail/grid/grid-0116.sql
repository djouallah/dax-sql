SELECT customer_id, COUNT(*) AS v
FROM returns
WHERE return_id IS NOT NULL AND return_id <> '' AND return_id <> 'R2'
GROUP BY customer_id
