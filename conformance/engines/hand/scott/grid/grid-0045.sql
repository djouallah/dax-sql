SELECT comm, count(comm) AS v FROM emp WHERE empno BETWEEN 7369 AND 7654 GROUP BY comm
