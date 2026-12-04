SELECT e.comm, sum(b.comm) FROM bonus b JOIN emp e ON b.ename = e.ename WHERE e.empno IS NOT NULL GROUP BY e.comm
