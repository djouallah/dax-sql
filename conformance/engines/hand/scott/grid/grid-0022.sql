SELECT d.deptno, e.deptno, sum(e.sal) FROM emp e JOIN dept d ON d.deptno = e.deptno GROUP BY d.deptno, e.deptno
