SELECT d.dname, COUNT(e.empno) AS emp_count, SUM(e.sal) AS sum_sal, AVG(CAST(e.sal AS DOUBLE)) AS avg_sal
FROM dept d LEFT JOIN emp e ON e.deptno = d.deptno
GROUP BY d.dname ORDER BY d.dname
