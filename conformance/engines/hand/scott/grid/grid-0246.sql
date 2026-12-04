SELECT dname, count(*) FROM dept WHERE NOT (coalesce(deptno, 0) = 40) OR coalesce(loc, '') = 'DALLAS' GROUP BY dname
