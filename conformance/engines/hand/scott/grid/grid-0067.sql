SELECT ename, avg(CAST(sal AS DOUBLE)) FROM emp GROUP BY ename ORDER BY ename
