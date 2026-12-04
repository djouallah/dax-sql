SELECT comm, count(comm) FROM emp GROUP BY comm HAVING avg(sal::DOUBLE) IS NOT NULL
