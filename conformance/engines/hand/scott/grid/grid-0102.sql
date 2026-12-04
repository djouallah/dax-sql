-- Each employee with its manager (none for a blank mgr), counted by the manager's commission.
SELECT o.comm, coalesce(count(DISTINCT f.empno), 0)
FROM emp f LEFT JOIN emp o ON f.mgr = o.empno
GROUP BY o.comm
