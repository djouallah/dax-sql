SELECT e.empno, count(*) FROM pet p JOIN emp e ON p.empno = e.empno GROUP BY e.empno
