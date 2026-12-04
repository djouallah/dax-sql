SELECT time, v FROM (
  SELECT time, count(DISTINCT date) + max(CASE WHEN date IS NULL THEN 1 ELSE 0 END) AS v FROM fct_summary GROUP BY time
  UNION ALL
  SELECT NULL, count(DISTINCT date) + max(CASE WHEN date IS NULL THEN 1 ELSE 0 END) FROM fct_summary)
ORDER BY (time IS NULL), time
