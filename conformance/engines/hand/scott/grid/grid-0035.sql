SELECT comm, avg(CAST(sal AS DOUBLE)) FROM emp WHERE comm IS NOT NULL OR NOT (coalesce(empno, 0) = 7839) GROUP BY comm
