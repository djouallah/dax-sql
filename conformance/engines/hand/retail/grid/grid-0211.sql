SELECT customer_id, v
FROM (
  SELECT customer_id, COUNT(*) AS v, 0 AS lvl FROM visits GROUP BY customer_id
  UNION ALL
  SELECT NULL, COUNT(*), 1 FROM visits
)
ORDER BY lvl, customer_id NULLS FIRST
