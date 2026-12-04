-- The DAX has no limit; blank sorts first.
SELECT comm, sum(comm) FROM emp GROUP BY comm ORDER BY comm NULLS FIRST
