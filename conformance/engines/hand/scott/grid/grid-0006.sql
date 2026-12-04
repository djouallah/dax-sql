SELECT comm, count(comm) FROM emp WHERE ename IS NOT NULL AND hiredate IS NOT NULL GROUP BY comm
