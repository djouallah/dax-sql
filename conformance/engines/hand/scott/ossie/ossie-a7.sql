SELECT COUNT(*) AS emp_count, SUM(sal) AS sum_sal, AVG(CAST(sal AS DOUBLE)) AS avg_sal FROM emp WHERE deptno = 40
