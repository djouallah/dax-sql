-- b: each manager counted once, by its own commission.
SELECT o.sal, count(DISTINCT f.empno),
  count(DISTINCT CASE WHEN o.comm IS NOT NULL THEN o.empno END)
FROM emp f LEFT JOIN emp o ON f.mgr = o.empno
GROUP BY o.sal
