SELECT losal, count(*) FROM salgrade GROUP BY ROLLUP (losal) ORDER BY grouping(losal), losal NULLS FIRST
