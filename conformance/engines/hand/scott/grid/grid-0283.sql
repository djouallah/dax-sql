SELECT e.deptno, sum(b.comm) FROM bonus b LEFT JOIN emp e ON e.ename = b.ename GROUP BY e.deptno
