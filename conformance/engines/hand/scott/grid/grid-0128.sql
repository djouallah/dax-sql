SELECT o.empno, sum(f.sal) FROM emp f JOIN emp o ON f.mgr = o.empno GROUP BY o.empno
