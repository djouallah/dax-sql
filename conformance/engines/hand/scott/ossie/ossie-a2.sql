SELECT deptno, SUM(sal) AS sum_sal, COUNT(*) AS emp_count FROM emp GROUP BY deptno ORDER BY deptno
