SELECT customer_id, CASE WHEN COALESCE(SUM(amount), 0) = 0 THEN NULL ELSE CAST(SUM(amount) AS DOUBLE) / SUM(amount) END AS r FROM returns GROUP BY customer_id
