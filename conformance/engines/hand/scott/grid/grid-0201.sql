SELECT loc, count(*) AS v FROM dept GROUP BY ROLLUP (loc) ORDER BY loc IS NULL, loc
