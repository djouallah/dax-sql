SELECT losal, count(*) AS v FROM salgrade GROUP BY losal ORDER BY v DESC, losal NULLS FIRST
