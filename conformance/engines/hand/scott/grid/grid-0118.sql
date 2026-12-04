SELECT comm, sum(comm) FROM emp GROUP BY comm HAVING sum(comm) > 0
