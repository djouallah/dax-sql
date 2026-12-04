SELECT sal, CAST(sum(comm) AS DOUBLE) / NULLIF(count(*), 0) FROM bonus GROUP BY sal
