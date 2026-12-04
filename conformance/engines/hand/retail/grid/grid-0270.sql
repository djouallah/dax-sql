SELECT c.region, COUNT(*) AS a,
  (SELECT SUM(o.amount) FROM orders o JOIN customers c2 ON o.customer_id = c2.customer_id
   WHERE c2.region IS NOT DISTINCT FROM c.region) AS b
FROM customers c
GROUP BY c.region
