SELECT loc, count(*) FROM dept WHERE deptno < 20 AND dname = 'ACCOUNTING' GROUP BY loc
