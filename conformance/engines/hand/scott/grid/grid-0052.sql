SELECT d.dname, count(e.comm), count(DISTINCT d.deptno) FROM emp e JOIN dept d ON e.deptno = d.deptno GROUP BY d.dname
