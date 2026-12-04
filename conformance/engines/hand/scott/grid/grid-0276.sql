SELECT hisal, count(*) AS v FROM salgrade GROUP BY hisal ORDER BY v DESC, hisal NULLS FIRST
