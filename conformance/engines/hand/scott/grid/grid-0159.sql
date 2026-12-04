WITH j AS (SELECT f.empno AS fe, o.empno AS oe, o.ename FROM emp f JOIN emp o ON f.mgr = o.empno),
k AS (SELECT DISTINCT ename FROM j)
SELECT k.ename,
  (SELECT count(*) FROM emp e WHERE e.empno IN (SELECT fe FROM j WHERE j.ename = k.ename)),
  (SELECT sum(e.sal) FROM emp e WHERE e.empno IN (SELECT oe FROM j WHERE j.ename = k.ename))
FROM k
