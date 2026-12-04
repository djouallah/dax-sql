SELECT comm, job, avg(comm::DOUBLE) FROM emp GROUP BY comm, job
