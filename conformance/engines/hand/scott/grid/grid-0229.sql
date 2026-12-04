SELECT empno, CAST(sum(age) AS DOUBLE) / NULLIF(sum(age), 0) FROM pet GROUP BY empno
