SELECT c.customer_id, COUNT(*) AS a,
  COALESCE((SELECT COUNT(*) FROM returns r WHERE r.customer_id = c.customer_id), 0) AS b
FROM customers c
GROUP BY c.customer_id
