SELECT e.mgr, count(*), count(DISTINCT CASE WHEN e.comm IS NOT NULL THEN e.empno END) FROM pet p JOIN emp e ON p.empno = e.empno GROUP BY e.mgr
