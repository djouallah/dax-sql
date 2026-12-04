SELECT sal, sum(sal) FROM emp GROUP BY ROLLUP (sal) ORDER BY sal IS NULL, sal
