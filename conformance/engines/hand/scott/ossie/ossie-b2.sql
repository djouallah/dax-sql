SELECT e.job, SUM(e.sal) AS sum_sal, COUNT(*) AS emp_count
FROM emp e JOIN dept d ON e.deptno = d.deptno
WHERE d.loc = 'NEW YORK'
GROUP BY e.job ORDER BY e.job
