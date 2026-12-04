SELECT e.mgr, count(*) FROM bonus b LEFT JOIN emp e ON e.ename = b.ename GROUP BY e.mgr
