SELECT e.job, COUNT(DISTINCT d.deptno) AS dept_count, COUNT(*) AS emp_count
FROM emp e JOIN dept d ON e.deptno = d.deptno
WHERE e.sal > 1000
GROUP BY e.job ORDER BY e.job
