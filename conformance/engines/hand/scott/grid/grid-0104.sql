SELECT o.comm, coalesce(count(DISTINCT f.empno), 0)
FROM emp f LEFT JOIN emp o ON f.mgr = o.empno
WHERE coalesce(f.mgr, 0) <> 7839
GROUP BY o.comm
