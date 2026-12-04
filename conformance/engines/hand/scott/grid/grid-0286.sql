SELECT e.deptno, b.comm, count(*) FROM bonus b LEFT JOIN emp e ON e.ename = b.ename GROUP BY e.deptno, b.comm
