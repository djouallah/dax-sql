SELECT ename, count(*) FROM emp GROUP BY ename HAVING sum(comm) IS NOT NULL
