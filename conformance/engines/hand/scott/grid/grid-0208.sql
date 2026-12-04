SELECT e.deptno, sum(p.age) FROM pet p JOIN emp e ON p.empno = e.empno WHERE p.pname = 'STEALTH' GROUP BY e.deptno
