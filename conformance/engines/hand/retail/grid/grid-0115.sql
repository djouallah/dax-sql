SELECT customer_id, COUNT(*) AS v
FROM returns
WHERE COALESCE(amount, 0) >= 10 AND COALESCE(amount, 0) <= 25
GROUP BY customer_id
