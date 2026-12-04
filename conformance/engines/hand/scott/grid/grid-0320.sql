SELECT losal, count(*) FROM salgrade WHERE losal >= 2001 OR losal < 2001 GROUP BY losal
