-- ROLLUPADDISSUBTOTAL: each State, then the total row (State blank) last
SELECT State, v FROM (
  SELECT State, count(*) AS v, 0 AS lvl FROM dim_duid GROUP BY State
  UNION ALL SELECT NULL, count(*), 1 FROM dim_duid)
ORDER BY (State IS NULL), State
