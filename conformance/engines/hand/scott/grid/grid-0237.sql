SELECT e.job, sum(p.age),
  (SELECT avg(CAST(e2.sal AS DOUBLE)) FROM emp e2 WHERE e2.job IS NOT DISTINCT FROM e.job AND e2.empno IN (SELECT empno FROM pet))
FROM pet p JOIN emp e ON p.empno = e.empno GROUP BY e.job
