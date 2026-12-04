SELECT loc, count(*) FROM dept WHERE NOT (coalesce(loc, '') = 'CHICAGO') OR coalesce(deptno, 0) <> 10 GROUP BY loc
