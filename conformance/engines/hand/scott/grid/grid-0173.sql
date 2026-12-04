SELECT loc, count(*) AS v FROM dept GROUP BY loc ORDER BY v DESC, loc NULLS FIRST
