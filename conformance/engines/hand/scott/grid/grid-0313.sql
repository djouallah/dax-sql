SELECT e.empno, sum(e.sal),
  (SELECT sum(b.comm) FROM bonus b JOIN emp e2 ON e2.ename = b.ename WHERE e2.empno = e.empno)
FROM emp e GROUP BY e.empno
