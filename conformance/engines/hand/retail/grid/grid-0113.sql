SELECT customer_id, SUM(amount) AS a, SUM(amount) AS b
FROM returns
GROUP BY customer_id
