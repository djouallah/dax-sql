-- INTERSECT/EXCEPT keep the left table's duplicates; a blank matches a blank.
WITH m AS (SELECT mgr AS k FROM emp), o AS (SELECT empno AS k FROM pet),
     i AS (SELECT k FROM m WHERE EXISTS (SELECT 1 FROM o WHERE o.k IS NOT DISTINCT FROM m.k)),
     x AS (SELECT k FROM o WHERE NOT EXISTS (SELECT 1 FROM m WHERE m.k IS NOT DISTINCT FROM o.k))
SELECT
  (SELECT nullif(count(*), 0) FROM i),
  (SELECT nullif(count(*), 0) FROM i WHERE k IS NULL),
  (SELECT nullif(count(*), 0) FROM x),
  (SELECT nullif(count(*), 0) FROM x WHERE k IS NULL)
