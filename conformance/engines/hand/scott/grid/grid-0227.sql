SELECT deptno, count(*) FROM dept GROUP BY ROLLUP (deptno) ORDER BY deptno IS NULL, deptno
