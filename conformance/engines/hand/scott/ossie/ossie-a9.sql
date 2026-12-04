SELECT deptno, COUNT(*) AS emp_count, AVG(CAST(sal AS DOUBLE)) AS avg_sal
FROM emp GROUP BY ROLLUP (deptno) ORDER BY deptno IS NULL, deptno
