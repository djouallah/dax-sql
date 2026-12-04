SELECT grade, count(*) AS v FROM salgrade GROUP BY grade ORDER BY v DESC, grade NULLS FIRST
