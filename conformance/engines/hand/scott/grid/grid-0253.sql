SELECT hisal, count(*) FROM salgrade GROUP BY ROLLUP (hisal) ORDER BY GROUPING(hisal), hisal NULLS FIRST
