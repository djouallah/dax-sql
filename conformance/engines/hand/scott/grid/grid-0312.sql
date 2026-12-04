SELECT e.empno, sum(b.comm),
  (SELECT count(e2.comm) FROM emp e2 WHERE e2.empno IS NOT DISTINCT FROM e.empno AND e2.ename IN (SELECT ename FROM bonus))
FROM bonus b LEFT JOIN emp e ON e.ename = b.ename GROUP BY e.empno
