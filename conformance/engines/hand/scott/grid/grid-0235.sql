SELECT e.empno, p.age, sum(p.age) FROM pet p JOIN emp e ON p.empno = e.empno GROUP BY e.empno, p.age
