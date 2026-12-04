SELECT grade, count(*) FROM salgrade GROUP BY ROLLUP (grade) ORDER BY GROUPING(grade), grade NULLS FIRST
