SELECT c.region, COUNT(*) AS a,
  COALESCE((SELECT COUNT(*) FROM visits f JOIN customers c2 ON f.customer_id = c2.customer_id
            WHERE c2.region IS NOT DISTINCT FROM c.region AND COALESCE(c2.customer_id, '') <> ''), 0) AS b
FROM customers c
GROUP BY c.region
