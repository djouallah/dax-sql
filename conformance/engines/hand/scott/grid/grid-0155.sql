-- BLANK < 7566 is true (BLANK compares as 0)
SELECT o.sal, count(f.comm) FROM emp f JOIN emp o ON f.mgr = o.empno WHERE coalesce(o.mgr, 0) < 7566 GROUP BY o.sal
