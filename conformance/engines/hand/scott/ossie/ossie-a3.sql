SELECT deptno, SUM(sal) AS sum_sal, COUNT(*) AS emp_count FROM emp WHERE job <> 'CLERK' GROUP BY deptno ORDER BY deptno
