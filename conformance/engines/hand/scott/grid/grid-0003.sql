SELECT comm, sum(comm), avg(CAST(comm AS DOUBLE)) FROM emp GROUP BY comm
