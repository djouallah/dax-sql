SELECT empno, sum(age) AS v FROM pet GROUP BY empno ORDER BY v DESC NULLS LAST, empno NULLS FIRST
