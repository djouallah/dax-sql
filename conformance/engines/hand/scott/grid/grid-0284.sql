SELECT e.deptno, count(*) FROM bonus b JOIN emp e ON e.ename = b.ename WHERE e.hiredate IN (DATE '1987-05-23', DATE '1981-01-05') GROUP BY e.deptno
