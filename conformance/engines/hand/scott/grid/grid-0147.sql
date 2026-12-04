SELECT ename, count(comm) AS v FROM emp GROUP BY ename ORDER BY v DESC, ename NULLS FIRST
