SELECT dname, count(*) FROM dept WHERE dname IN ('SALES', 'ACCOUNTING') OR NOT (coalesce(dname, '') = 'SALES') GROUP BY dname
