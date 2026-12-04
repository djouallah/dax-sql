SELECT e.comm, count(*) FROM bonus b LEFT JOIN emp e ON b.ename = e.ename WHERE coalesce(b.job, '') <> 'PRESIDENT' GROUP BY e.comm
