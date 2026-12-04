SELECT empno, CAST(count(*) AS DOUBLE) / count(*) FROM pet GROUP BY empno
