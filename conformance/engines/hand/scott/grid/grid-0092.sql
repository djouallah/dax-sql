SELECT empno, count(*) FROM emp GROUP BY empno HAVING avg(comm::DOUBLE) > 0
