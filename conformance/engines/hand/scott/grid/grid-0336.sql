SELECT hisal, count(*) FROM salgrade WHERE grade < 4 AND NOT (grade = 2) GROUP BY hisal
