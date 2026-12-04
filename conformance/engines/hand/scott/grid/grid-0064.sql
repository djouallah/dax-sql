SELECT avg(CAST(comm AS DOUBLE)) FROM emp WHERE coalesce(comm, 0) = 0
