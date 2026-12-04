SELECT ename, count(*) FROM emp GROUP BY ROLLUP (ename) ORDER BY ename IS NULL, ename
