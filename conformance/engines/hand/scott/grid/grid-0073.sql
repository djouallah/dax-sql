SELECT ename, count(*) FROM emp WHERE coalesce(deptno, 0) >= 10 GROUP BY ename
