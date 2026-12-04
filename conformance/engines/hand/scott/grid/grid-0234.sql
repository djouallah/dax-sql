SELECT e.empno, sum(p.age) FROM pet p JOIN emp e ON p.empno = e.empno WHERE p.species IS NOT NULL AND p.species <> '' GROUP BY e.empno
