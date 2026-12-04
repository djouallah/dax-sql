SELECT o.comm, f.sal, sum(f.sal)
FROM emp f LEFT JOIN emp o ON f.mgr = o.empno
GROUP BY o.comm, f.sal
