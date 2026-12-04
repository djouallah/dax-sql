SELECT comm, CAST(count(*) AS DOUBLE) / nullif(sum(sal), 0) FROM emp GROUP BY comm
