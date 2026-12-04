SELECT e.comm, sum(p.age) FROM pet p JOIN emp e ON e.empno = p.empno WHERE p.empno = 7876 GROUP BY e.comm
