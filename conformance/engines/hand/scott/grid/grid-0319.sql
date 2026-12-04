SELECT losal, count(*) FROM salgrade WHERE losal < 3001 AND NOT (losal = 1401) GROUP BY losal
