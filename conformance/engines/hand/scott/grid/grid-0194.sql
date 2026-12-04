SELECT deptno, count(*) FROM dept WHERE (coalesce(deptno, 0) >= 10 AND coalesce(deptno, 0) <= 10) OR dname IS NOT NULL GROUP BY deptno
