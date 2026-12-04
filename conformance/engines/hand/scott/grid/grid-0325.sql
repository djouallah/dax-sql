SELECT empno, count(*) AS v FROM pet GROUP BY empno ORDER BY v DESC, empno NULLS FIRST
