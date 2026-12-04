SELECT ename, count(comm) * 2, count(comm) + 1, count(comm) FROM emp GROUP BY ename
