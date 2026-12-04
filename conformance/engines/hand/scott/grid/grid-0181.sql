SELECT e.comm, count(*) FROM pet p JOIN emp e ON e.empno = p.empno WHERE e.deptno < 30 GROUP BY e.comm
