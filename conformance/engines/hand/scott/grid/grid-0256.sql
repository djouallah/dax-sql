SELECT dname, count(*) FROM dept WHERE coalesce(deptno, 0) >= 10 AND coalesce(deptno, 0) <= 30 GROUP BY dname
