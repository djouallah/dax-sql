SELECT f.ename, avg(o.sal::DOUBLE)
FROM emp f LEFT JOIN emp o ON f.mgr = o.empno
GROUP BY f.ename
