SELECT comm, count(*) AS v FROM emp GROUP BY comm ORDER BY v DESC, comm NULLS FIRST
