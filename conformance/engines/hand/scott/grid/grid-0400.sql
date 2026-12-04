SELECT losal, count(*) FROM salgrade WHERE coalesce(grade, 0) >= 1 OR coalesce(grade, 0) <> 4 GROUP BY losal
