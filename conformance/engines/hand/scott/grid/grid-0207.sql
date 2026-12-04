SELECT e.deptno, count(*) FROM pet p JOIN emp e ON p.empno = e.empno WHERE e.ename IN ('WARD', 'SCOTT') GROUP BY e.deptno
