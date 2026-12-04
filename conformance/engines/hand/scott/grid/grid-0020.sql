SELECT d.deptno, count(*) FROM emp e JOIN dept d ON d.deptno = e.deptno WHERE d.deptno = 20 GROUP BY d.deptno
