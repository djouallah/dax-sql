SELECT ename, avg(CAST(comm AS DOUBLE)) FROM emp
WHERE coalesce(hiredate, DATE '1899-12-30') >= DATE '1981-01-05' OR coalesce(mgr, 0) = 7839 GROUP BY ename
