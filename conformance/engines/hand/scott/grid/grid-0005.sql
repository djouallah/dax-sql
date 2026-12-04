SELECT comm, avg(CAST(sal AS DOUBLE)) FROM emp WHERE empno < 7844 GROUP BY comm
