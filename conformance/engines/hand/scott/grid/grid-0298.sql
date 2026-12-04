SELECT grade, count(*) AS v FROM salgrade GROUP BY grade HAVING count(*) > 0
