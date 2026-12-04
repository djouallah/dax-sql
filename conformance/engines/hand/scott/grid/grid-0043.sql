WITH g AS (SELECT comm, avg(CAST(sal AS DOUBLE)) AS m FROM emp GROUP BY comm)
SELECT comm, m * 2, coalesce(m, 0) + 1, coalesce(m, 0) FROM g
