SELECT dname, count(*) FROM dept WHERE coalesce(dname, '') <> 'OPERATIONS' AND coalesce(dname, '') <> 'SALES' GROUP BY dname
