SELECT deptno, count(*) FROM dept WHERE dname IS NOT NULL GROUP BY deptno
