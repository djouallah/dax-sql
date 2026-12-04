SELECT ename, count(comm) FROM emp WHERE coalesce(deptno, 0) >= 10 AND coalesce(deptno, 0) <= 10 GROUP BY ename
