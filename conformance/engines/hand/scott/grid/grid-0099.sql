SELECT empno, sum(sal)::DOUBLE / nullif(avg(sal::DOUBLE), 0) FROM emp GROUP BY empno
