SELECT losal, count(*) FROM salgrade WHERE hisal IS NOT NULL AND losal IS NOT NULL GROUP BY losal
