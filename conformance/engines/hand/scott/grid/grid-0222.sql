SELECT dname, count(*) FROM dept GROUP BY dname HAVING count(*) > 0
