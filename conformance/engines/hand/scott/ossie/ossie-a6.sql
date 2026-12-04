SELECT deptno, COUNT(*) AS emp_count, COUNT(comm) AS comm_count, SUM(comm) AS sum_comm, AVG(CAST(comm AS DOUBLE)) AS avg_comm
FROM emp GROUP BY deptno ORDER BY deptno
