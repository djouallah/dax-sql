SELECT empno, avg(comm::DOUBLE) FROM emp GROUP BY empno HAVING avg(comm::DOUBLE) IS NOT NULL
