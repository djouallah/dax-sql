SELECT count(*) FROM dept WHERE coalesce(dname, '') = 'SALES'
