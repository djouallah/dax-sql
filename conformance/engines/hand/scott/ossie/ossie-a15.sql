SELECT deptno, SUM(sal) + COALESCE(SUM(comm), 0) AS total_pay FROM emp GROUP BY deptno ORDER BY deptno
