SELECT ename, avg(CAST(sal AS DOUBLE)), sum(sal) FROM emp GROUP BY ename
