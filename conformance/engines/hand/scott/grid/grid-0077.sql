SELECT d.dname, avg(CAST(e.comm AS DOUBLE)) FROM emp e JOIN dept d ON e.deptno = d.deptno WHERE e.hiredate IS NOT NULL GROUP BY d.dname
