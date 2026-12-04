SELECT customer_id, return_id, COUNT(*) AS v
FROM returns
GROUP BY customer_id, return_id
