SELECT e.job, COUNT(DISTINCT d.deptno) AS dept_count
FROM emp e JOIN dept d ON e.deptno = d.deptno
GROUP BY e.job HAVING COUNT(DISTINCT d.deptno) > 1 ORDER BY e.job
