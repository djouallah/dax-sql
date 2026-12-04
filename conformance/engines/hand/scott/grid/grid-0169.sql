SELECT count(*) FROM dept WHERE NOT (coalesce(dname, '') = 'ACCOUNTING')
