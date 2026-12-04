SELECT empno, sum(age) FROM pet GROUP BY empno HAVING coalesce(sum(age), 0) > 0
