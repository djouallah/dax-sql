SELECT empno, avg(sal::DOUBLE) FROM emp WHERE job = 'MANAGER' AND coalesce(deptno, 0) <> 30 GROUP BY empno
