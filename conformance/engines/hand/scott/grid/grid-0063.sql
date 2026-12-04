SELECT ename, count(*) FROM emp WHERE mgr IS NOT NULL OR deptno IS NOT NULL GROUP BY ename
