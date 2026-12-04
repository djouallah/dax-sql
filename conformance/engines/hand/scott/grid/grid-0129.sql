-- BLANK <> 7698 is true (BLANK compares as 0)
SELECT o.empno, avg(CAST(f.sal AS DOUBLE)) FROM emp f JOIN emp o ON f.mgr = o.empno
WHERE coalesce(o.mgr, 0) <> 7698 GROUP BY o.empno
