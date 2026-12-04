SELECT e.mgr, count(*),
  (SELECT avg(CAST(e2.sal AS DOUBLE)) FROM emp e2
    WHERE e2.mgr IS NOT DISTINCT FROM e.mgr AND e2.ename IN (SELECT ename FROM bonus))
FROM bonus b LEFT JOIN emp e ON e.ename = b.ename GROUP BY e.mgr
