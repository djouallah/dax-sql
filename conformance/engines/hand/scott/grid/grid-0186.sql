SELECT e.ename, avg(CAST(e.comm AS DOUBLE)), (SELECT count(*) FROM pet p WHERE p.empno IN (SELECT e2.empno FROM emp e2 WHERE e2.ename = e.ename))
FROM emp e GROUP BY e.ename
