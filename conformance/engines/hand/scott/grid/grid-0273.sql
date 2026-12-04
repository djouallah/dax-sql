SELECT hisal, count(*) FROM salgrade GROUP BY hisal HAVING count(*) > 0
