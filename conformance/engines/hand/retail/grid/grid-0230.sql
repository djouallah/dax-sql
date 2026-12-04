SELECT visit_id, v
FROM (
  SELECT visit_id, COUNT(*) AS v, 0 AS lvl FROM visits GROUP BY visit_id
  UNION ALL
  SELECT NULL, COUNT(*), 1 FROM visits
)
ORDER BY lvl, visit_id NULLS FIRST
