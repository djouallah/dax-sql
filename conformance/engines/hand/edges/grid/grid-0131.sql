-- per date plus the grand total (date blank), total last
SELECT d, v FROM (
  SELECT t."Date" AS d, SUM(t.Target) AS v, 0 AS lvl FROM Target AS t GROUP BY t."Date"
  UNION ALL
  SELECT NULL, SUM(t.Target), 1 FROM Target AS t
) AS s
ORDER BY (d IS NULL), d
