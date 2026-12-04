SELECT o.sal, sum(f.comm) FROM emp f JOIN emp o ON f.mgr = o.empno GROUP BY o.sal
