SELECT d.deptno, count(*) FROM emp e JOIN dept d ON d.deptno = e.deptno GROUP BY d.deptno
