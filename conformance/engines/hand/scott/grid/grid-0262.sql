WITH g AS (SELECT e.mgr, count(*) AS a FROM bonus b LEFT JOIN emp e ON b.ename = e.ename GROUP BY e.mgr),
o AS (SELECT mgr, avg(CAST(comm AS DOUBLE)) AS b FROM emp WHERE ename IN (SELECT ename FROM bonus) GROUP BY mgr)
SELECT g.mgr, g.a, o.b FROM g LEFT JOIN o ON g.mgr IS NOT DISTINCT FROM o.mgr
