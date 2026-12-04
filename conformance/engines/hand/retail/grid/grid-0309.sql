SELECT c.customer_id,
  COALESCE((SELECT COUNT(*) FROM returns r WHERE r.customer_id = c.customer_id), 0) AS x,
  COALESCE((SELECT COUNT(*) FROM visits f WHERE f.customer_id = c.customer_id), 0) AS y
FROM customers c
GROUP BY c.customer_id
