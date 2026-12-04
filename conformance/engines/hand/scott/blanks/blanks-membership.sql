-- IN, CONTAINSROW, TREATAS are strict: BLANK matches only BLANK. COUNTROWS of nothing is BLANK.
SELECT
  (SELECT nullif(count(*), 0) FROM pet p
     WHERE EXISTS (SELECT 1 FROM emp e WHERE e.mgr IS NOT DISTINCT FROM p.empno)),
  (SELECT nullif(count(*), 0) FROM pet p WHERE p.empno IS NULL),
  (SELECT nullif(count(*), 0) FROM pet p WHERE p.empno IS NOT DISTINCT FROM 0),
  (SELECT EXISTS (SELECT 1 FROM emp e WHERE e.mgr IS NULL)),
  (SELECT nullif(count(*), 0) FROM pet p WHERE p.empno IS NULL),
  (SELECT min(ename) FROM emp e WHERE e.mgr IS NULL)
