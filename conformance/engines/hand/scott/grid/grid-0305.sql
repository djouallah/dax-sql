SELECT sal, CAST(count(*) AS DOUBLE) / count(*) FROM bonus GROUP BY sal
