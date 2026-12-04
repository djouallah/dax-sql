SELECT e.empno, sum(p.age) FROM pet p JOIN emp e ON p.empno = e.empno WHERE e.deptno < 10 GROUP BY e.empno
