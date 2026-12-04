SELECT losal, count(*) FROM salgrade GROUP BY losal HAVING count(*) > 0
