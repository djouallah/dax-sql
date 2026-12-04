-- RANKX over the literal table: a blank compares as 0; SKIP counts rows ahead, DENSE distinct values ahead.
WITH t(v1, v2) AS (VALUES (1, 5), (2, 0), (3, NULL), (4, -3), (5, 0), (6, NULL), (7, 2)),
z AS (SELECT v1, v2, coalesce(v2, 0) AS x FROM t)
SELECT a.v1, a.v2,
  1 + (SELECT count(*) FROM z b WHERE b.x > a.x),
  1 + (SELECT count(DISTINCT b.x) FROM z b WHERE b.x > a.x),
  1 + (SELECT count(*) FROM z b WHERE b.x < a.x),
  1 + (SELECT count(DISTINCT b.x) FROM z b WHERE b.x < a.x)
FROM z a ORDER BY a.v1
