SELECT comm, sum(sal) FROM emp GROUP BY comm HAVING sum(sal) IS NOT NULL
