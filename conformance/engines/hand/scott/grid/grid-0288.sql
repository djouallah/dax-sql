SELECT e.mgr, sum(e.sal),
  (SELECT sum(b.comm) FROM bonus b JOIN emp e2 ON e2.ename = b.ename WHERE e2.mgr IS NOT DISTINCT FROM e.mgr)
FROM emp e GROUP BY e.mgr
