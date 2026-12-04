-- == : BLANK matches only BLANK.
SELECT e.ename, p.pname
FROM emp e JOIN pet p ON p.empno IS NOT DISTINCT FROM e.mgr
ORDER BY e.ename, p.pname
