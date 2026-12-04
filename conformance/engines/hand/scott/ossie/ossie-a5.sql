SELECT deptno, CAST(SUM(sal) AS DOUBLE) / COUNT(*) AS sal_per_emp, AVG(CAST(sal AS DOUBLE)) AS avg_sal,
  SUM(sal) + COALESCE(SUM(comm), 0) AS total_pay
FROM emp GROUP BY deptno ORDER BY deptno
