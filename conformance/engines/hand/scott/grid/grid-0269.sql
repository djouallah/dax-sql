SELECT loc, count(*) FROM dept WHERE dname IN ('OPERATIONS', 'RESEARCH') GROUP BY loc
