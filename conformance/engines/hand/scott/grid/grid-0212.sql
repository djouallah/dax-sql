SELECT e.mgr, sum(e.sal),
  (SELECT sum(p.age) FROM pet p JOIN emp e2 ON p.empno = e2.empno WHERE e2.mgr IS NOT DISTINCT FROM e.mgr)
FROM emp e GROUP BY e.mgr
