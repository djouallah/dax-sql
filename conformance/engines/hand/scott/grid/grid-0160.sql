WITH j AS (SELECT o.empno AS oe, o.ename, f.empno AS fe FROM emp o LEFT JOIN emp f ON f.mgr = o.empno),
k AS (SELECT DISTINCT ename FROM j)
SELECT k.ename,
  (SELECT sum(e.comm) FROM emp e WHERE e.empno IN (SELECT oe FROM j WHERE j.ename IS NOT DISTINCT FROM k.ename)),
  (SELECT avg(CAST(e.comm AS DOUBLE)) FROM emp e WHERE e.empno IN (SELECT fe FROM j WHERE j.ename IS NOT DISTINCT FROM k.ename))
FROM k
