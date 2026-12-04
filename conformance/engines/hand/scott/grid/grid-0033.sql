SELECT comm, sum(sal) FROM emp WHERE hiredate < DATE '1981-09-08' GROUP BY comm
