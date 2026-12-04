SELECT ename, sum(comm) FROM emp WHERE coalesce(sal, 0) <> 1300 GROUP BY ename
