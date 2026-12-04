SELECT o.empno, avg(CAST(f.sal AS DOUBLE)) FROM emp f JOIN emp o ON f.mgr = o.empno
WHERE coalesce(f.deptno, 0) < 10 GROUP BY o.empno
