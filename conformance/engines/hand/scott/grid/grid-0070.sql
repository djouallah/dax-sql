SELECT deptno, count(comm) FROM emp GROUP BY ROLLUP (deptno) ORDER BY grouping(deptno), deptno
