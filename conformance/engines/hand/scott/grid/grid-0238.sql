SELECT e.job, count(*),
  (SELECT sum(p.age) FROM pet p JOIN emp e2 ON p.empno = e2.empno WHERE e2.job IS NOT DISTINCT FROM e.job)
FROM emp e GROUP BY e.job
