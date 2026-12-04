SELECT customer_id, COUNT(*) * 2 AS a, COUNT(*) + 1 AS b, COUNT(*) AS c
FROM customers
GROUP BY customer_id
