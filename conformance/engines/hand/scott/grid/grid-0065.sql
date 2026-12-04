SELECT ename, avg(CAST(comm AS DOUBLE)) FROM emp GROUP BY ename HAVING count(*) > 0
