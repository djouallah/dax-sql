SELECT e.mgr, count(*) FROM bonus b LEFT JOIN emp e ON e.ename = b.ename WHERE b.sal <> 5000 GROUP BY e.mgr
