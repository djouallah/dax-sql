SELECT count(comm) FROM emp WHERE coalesce(comm, 0) >= 0 AND coalesce(comm, 0) <= 0
