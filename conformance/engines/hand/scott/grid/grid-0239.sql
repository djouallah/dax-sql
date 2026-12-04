SELECT p.empno, count(DISTINCT e.empno) FROM pet p JOIN emp e ON p.empno = e.empno GROUP BY p.empno
