SELECT grade, count(*) FROM salgrade WHERE hisal = 2000 AND losal IN (1201, 3001) GROUP BY grade
