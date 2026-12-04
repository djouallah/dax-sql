SELECT count(f.comm) FROM emp f LEFT JOIN emp o ON f.mgr = o.empno
