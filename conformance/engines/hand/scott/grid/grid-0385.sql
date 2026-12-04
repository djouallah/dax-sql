SELECT losal, count(*) FROM salgrade WHERE coalesce(losal, 0) <> 1201 OR coalesce(grade, 0) < 4 GROUP BY losal
