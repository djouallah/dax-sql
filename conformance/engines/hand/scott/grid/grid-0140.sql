SELECT ename, sum(comm) FROM emp WHERE hiredate < DATE '1981-09-28' GROUP BY ename
