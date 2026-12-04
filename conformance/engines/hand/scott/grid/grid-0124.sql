-- BLANK * 2 = BLANK, BLANK + 1 = 1
SELECT comm, sum(comm) * 2, coalesce(sum(comm), 0) + 1, coalesce(sum(comm), 0) FROM emp GROUP BY comm
