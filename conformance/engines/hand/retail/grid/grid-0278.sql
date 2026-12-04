SELECT c.region, COUNT(*) AS a,
  (SELECT SUM(r.amount) FROM returns r JOIN customers c2 ON r.customer_id = c2.customer_id
   WHERE c2.region IS NOT DISTINCT FROM c.region) AS b
FROM customers c
GROUP BY c.region
