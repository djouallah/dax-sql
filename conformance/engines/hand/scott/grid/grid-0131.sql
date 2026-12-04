SELECT o.empno, f.job, count(f.comm) FROM emp f JOIN emp o ON f.mgr = o.empno GROUP BY o.empno, f.job
