SELECT customer_id, SUM(amount) * 2 AS a, COALESCE(SUM(amount), 0) + 1 AS b, COALESCE(SUM(amount), 0) AS c
FROM orders
GROUP BY customer_id
