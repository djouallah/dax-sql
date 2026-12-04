SELECT dname, count(*) FROM dept WHERE dname = 'SALES' AND NOT (coalesce(loc, '') = 'CHICAGO') GROUP BY dname
