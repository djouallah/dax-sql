SELECT d.dname, SUM(e.sal) AS sum_sal, COUNT(*) AS emp_count
FROM emp e JOIN dept d ON e.deptno = d.deptno
GROUP BY d.dname ORDER BY d.dname
