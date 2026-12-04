SELECT comm, sum(comm) FROM emp GROUP BY comm HAVING coalesce(avg(CAST(comm AS DOUBLE)), 0) > 0
