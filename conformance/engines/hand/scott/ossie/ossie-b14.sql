WITH j AS (SELECT e.* FROM emp e JOIN dept d ON e.deptno = d.deptno)
SELECT COUNT(DISTINCT deptno) AS dept_count, COUNT(*) AS emp_count, SUM(sal) AS sum_sal,
  CAST(SUM(sal) AS DOUBLE) / COUNT(DISTINCT deptno) AS sal_per_dept
FROM j
