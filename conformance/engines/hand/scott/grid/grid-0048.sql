SELECT d.loc, count(*) FROM emp e JOIN dept d ON e.deptno = d.deptno WHERE d.dname IS NOT NULL AND d.dname <> '' GROUP BY d.loc
