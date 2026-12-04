SELECT ename, sum(comm) FROM emp WHERE coalesce(deptno, 0) >= 20 AND ename IN ('JONES', 'TURNER') GROUP BY ename
