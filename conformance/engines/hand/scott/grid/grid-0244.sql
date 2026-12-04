SELECT dname, count(*) FROM dept WHERE NOT (coalesce(dname, '') = 'RESEARCH') GROUP BY dname
