SELECT empno, comm, avg(comm::DOUBLE) FROM emp GROUP BY empno, comm
