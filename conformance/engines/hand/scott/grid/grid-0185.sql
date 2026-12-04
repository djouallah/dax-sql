-- b: COUNTA(comm) over the distinct owners of the ename's pets
SELECT e.ename, count(*), (SELECT count(e2.comm) FROM emp e2 WHERE e2.ename = e.ename AND e2.empno IN (SELECT empno FROM pet))
FROM pet p JOIN emp e ON e.empno = p.empno GROUP BY e.ename
