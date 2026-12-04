SELECT losal, count(*) FROM salgrade WHERE hisal IS NOT NULL AND hisal IN (2000, 1200) GROUP BY losal
