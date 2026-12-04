SELECT customer_id, COUNT(*) AS v
FROM returns
GROUP BY customer_id
