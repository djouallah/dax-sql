SELECT comm, CAST(count(comm) AS DOUBLE) / count(*) FROM emp GROUP BY comm
