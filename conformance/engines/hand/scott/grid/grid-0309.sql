SELECT e.mgr, sum(b.comm) FROM bonus b JOIN emp e ON e.ename = b.ename WHERE e.job <> 'ANALYST' GROUP BY e.mgr
