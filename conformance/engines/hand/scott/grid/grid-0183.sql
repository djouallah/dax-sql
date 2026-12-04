SELECT e.comm, p.empno, count(*) FROM pet p JOIN emp e ON e.empno = p.empno GROUP BY e.comm, p.empno
