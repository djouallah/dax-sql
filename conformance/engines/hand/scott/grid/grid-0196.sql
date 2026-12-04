SELECT deptno, count(*) FROM dept GROUP BY deptno HAVING count(*) > 0
