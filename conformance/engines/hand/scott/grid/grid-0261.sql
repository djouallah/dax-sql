SELECT e.comm, b.comm, count(*) FROM bonus b LEFT JOIN emp e ON b.ename = e.ename GROUP BY e.comm, b.comm
