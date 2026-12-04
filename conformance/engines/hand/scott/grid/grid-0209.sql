SELECT e.deptno, p.pname, sum(p.age) FROM pet p JOIN emp e ON p.empno = e.empno GROUP BY e.deptno, p.pname
