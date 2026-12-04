SELECT c.region,
  (SELECT SUM(o.amount) FROM orders o JOIN customers c2 ON o.customer_id = c2.customer_id
   WHERE c2.region IS NOT DISTINCT FROM c.region) AS x,
  COALESCE((SELECT COUNT(*) FROM visits f JOIN customers c2 ON f.customer_id = c2.customer_id
   WHERE c2.region IS NOT DISTINCT FROM c.region), 0) AS y
FROM customers c
GROUP BY c.region
