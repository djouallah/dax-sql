SELECT d.loc, count(*) FROM emp e JOIN dept d ON e.deptno = d.deptno WHERE e.sal >= 5000 GROUP BY d.loc
