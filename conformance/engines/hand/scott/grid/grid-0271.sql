SELECT loc, count(*) FROM dept WHERE coalesce(loc, '') = 'DALLAS' OR coalesce(dname, '') = 'OPERATIONS' GROUP BY loc
