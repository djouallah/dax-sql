SELECT c.customer_id, COUNT(*) AS a,
  (SELECT SUM(o.amount) FROM orders o WHERE o.customer_id = c.customer_id) AS b
FROM customers c
GROUP BY c.customer_id
