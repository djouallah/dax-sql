SELECT loc, count(*) FROM dept WHERE dname IN ('OPERATIONS', 'SALES') GROUP BY loc
