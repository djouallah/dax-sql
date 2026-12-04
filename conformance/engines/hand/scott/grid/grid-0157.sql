SELECT o.sal, f.mgr, count(*) FROM emp f JOIN emp o ON f.mgr = o.empno GROUP BY o.sal, f.mgr
