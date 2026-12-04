SELECT customer_id, SUM(amount) AS v
FROM returns
WHERE customer_id = 'C4' OR amount IS NOT NULL
GROUP BY customer_id
