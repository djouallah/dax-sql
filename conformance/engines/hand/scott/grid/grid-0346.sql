SELECT job, CAST(sum(comm) AS DOUBLE) / NULLIF(sum(comm), 0) FROM bonus GROUP BY job
