-- BLANK sorts below every value: last when descending
SELECT comm, sum(comm) AS v FROM emp GROUP BY comm ORDER BY v DESC NULLS LAST, comm NULLS FIRST
