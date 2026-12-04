SELECT f.mgr, count(DISTINCT o.empno) FROM emp f JOIN emp o ON f.mgr = o.empno GROUP BY f.mgr
