SELECT ename, sum(sal) AS v FROM emp GROUP BY ename ORDER BY v DESC NULLS LAST, ename
