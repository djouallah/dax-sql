SELECT loc, count(*) FROM dept WHERE coalesce(deptno, 0) >= 30 AND NOT (coalesce(dname, '') = 'RESEARCH') GROUP BY loc
