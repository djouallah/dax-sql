-- DAX: BLANK <> 0 is false (BLANK equals 0).
SELECT empno, sum(sal) FROM emp WHERE coalesce(comm, 0) <> 0 GROUP BY empno
