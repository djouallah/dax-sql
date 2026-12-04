-- EXCEPT and INTERSECT keep the left table's rows (duplicates too) found / not found in the right;
-- a blank matches a blank
WITH a AS (SELECT * FROM (VALUES (1), (1), (2), (3)) t(v)),
     b AS (SELECT * FROM (VALUES (2)) t(v)),
     c AS (SELECT * FROM (VALUES (1), (1), (2)) t(v)),
     d AS (SELECT * FROM (VALUES (1)) t(v)),
     e AS (SELECT * FROM (VALUES (NULL), (1)) t(v)),
     f AS (SELECT * FROM (VALUES (NULL)) t(v)),
     ex AS (SELECT v FROM a WHERE NOT EXISTS (SELECT 1 FROM b WHERE b.v IS NOT DISTINCT FROM a.v))
SELECT
  (SELECT count(*) FROM ex),
  (SELECT count(*) FROM c WHERE EXISTS (SELECT 1 FROM d WHERE d.v IS NOT DISTINCT FROM c.v)),
  (SELECT count(DISTINCT v) FROM ex),
  (SELECT count(*) FROM e WHERE EXISTS (SELECT 1 FROM f WHERE f.v IS NOT DISTINCT FROM e.v))
