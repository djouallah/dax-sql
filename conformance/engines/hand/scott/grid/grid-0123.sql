SELECT deptno, avg(CAST(sal AS DOUBLE)) FROM emp GROUP BY ROLLUP (deptno) ORDER BY deptno IS NULL, deptno
