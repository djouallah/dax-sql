-- = : BLANK equals 0 and BLANK, so KING (no manager) meets TRAMP (no owner).
SELECT e.ename, p.pname
FROM emp e JOIN pet p ON coalesce(p.empno, 0) = coalesce(e.mgr, 0)
ORDER BY e.ename, p.pname
