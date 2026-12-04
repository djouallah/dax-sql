SELECT hisal, count(*) FROM salgrade WHERE grade < 2 OR (losal >= 700 AND losal <= 3001) GROUP BY hisal
