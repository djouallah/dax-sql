SELECT o.sal, sum(f.comm) FROM emp f JOIN emp o ON f.mgr = o.empno WHERE f.job IN ('ANALYST', 'PRESIDENT') GROUP BY o.sal
