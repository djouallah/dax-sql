-- ROLLUPADDISSUBTOTAL: one row per dname, then the grand total with a blank dname
SELECT dname, v FROM (
  SELECT dname, count(*) AS v, 0 AS lvl FROM dept GROUP BY dname
  UNION ALL SELECT NULL, count(*), 1 FROM dept
) ORDER BY lvl, dname NULLS FIRST
