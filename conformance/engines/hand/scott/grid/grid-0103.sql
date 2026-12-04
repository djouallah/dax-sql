-- A blank manager's mgr compares as 0.
SELECT o.comm, sum(f.comm)
FROM emp f LEFT JOIN emp o ON f.mgr = o.empno
WHERE coalesce(o.mgr, 0) >= 7902
GROUP BY o.comm
