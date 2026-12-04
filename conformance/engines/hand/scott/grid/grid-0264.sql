SELECT b.job, count(DISTINCT e.ename) FROM bonus b LEFT JOIN emp e ON b.ename = e.ename GROUP BY b.job
