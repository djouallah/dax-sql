SELECT grade, count(*) FROM salgrade WHERE NOT (losal = 1401) OR hisal IN (3000, 1200) GROUP BY grade
