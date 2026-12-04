SELECT deptno, SUM(sal) AS payroll, COUNT(*) AS headcount
FROM emp WHERE job IN ('CLERK', 'SALESMAN')
GROUP BY deptno ORDER BY deptno
