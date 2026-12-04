-- DAX: a blank mgr compares as 0.
SELECT empno, sum(sal) FROM emp
WHERE (coalesce(sal, 0) >= 800 AND coalesce(sal, 0) <= 1500) OR coalesce(mgr, 0) <> 7788
GROUP BY empno
