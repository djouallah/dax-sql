SELECT loc, count(*) FROM dept GROUP BY loc HAVING count(*) > 0
