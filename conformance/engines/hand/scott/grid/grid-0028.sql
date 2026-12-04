SELECT d.dname, sum(p.age) FROM pet p JOIN emp e ON e.empno = p.empno JOIN dept d ON d.deptno = e.deptno GROUP BY d.dname
