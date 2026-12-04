SELECT empno, sum(sal) AS v FROM emp GROUP BY empno ORDER BY v DESC NULLS LAST, empno
