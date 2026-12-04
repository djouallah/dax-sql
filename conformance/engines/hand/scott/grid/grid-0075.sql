SELECT d.dname, sum(e.comm) FROM emp e JOIN dept d ON e.deptno = d.deptno GROUP BY d.dname
