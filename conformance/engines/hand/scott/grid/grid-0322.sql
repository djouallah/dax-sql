SELECT empno, sum(age) FROM pet GROUP BY empno HAVING count(*) > 0
