-- each manager (an emp's mgr matching an empno) with the manager's own sal
SELECT f.mgr, sum(o.sal) FROM (SELECT DISTINCT mgr FROM emp WHERE mgr IS NOT NULL) f JOIN emp o ON o.empno = f.mgr GROUP BY f.mgr
