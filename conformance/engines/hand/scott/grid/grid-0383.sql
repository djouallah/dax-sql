SELECT losal, count(*) FROM salgrade WHERE coalesce(losal, 0) <> 3001 GROUP BY losal
