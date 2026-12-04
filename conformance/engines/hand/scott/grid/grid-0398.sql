SELECT empno, count(*) FROM pet WHERE coalesce(age, 0) < 3 GROUP BY empno
