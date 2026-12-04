SELECT ename, sum(comm) FROM bonus GROUP BY ROLLUP (ename) ORDER BY ename IS NULL, ename
