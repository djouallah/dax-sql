SELECT hisal, count(*) FROM salgrade WHERE NOT (hisal = 2000) GROUP BY hisal
