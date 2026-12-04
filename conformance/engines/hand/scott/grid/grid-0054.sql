SELECT e.empno, count(DISTINCT d.deptno) FROM emp e JOIN dept d ON e.deptno = d.deptno GROUP BY e.empno
