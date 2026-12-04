SELECT d.loc, e.ename, avg(CAST(e.comm AS DOUBLE)) FROM emp e JOIN dept d ON e.deptno = d.deptno GROUP BY d.loc, e.ename
