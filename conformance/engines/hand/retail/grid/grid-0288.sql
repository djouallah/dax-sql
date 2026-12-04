SELECT c.customer_id, COUNT(*) AS a,
  (SELECT SUM(r.amount) FROM returns r WHERE r.customer_id = c.customer_id) AS b
FROM customers c
GROUP BY c.customer_id
