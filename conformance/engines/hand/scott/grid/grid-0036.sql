SELECT sum(comm) FROM emp WHERE NOT (coalesce(sal, 0) = 1500)
