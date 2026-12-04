SELECT p.pname, e.ename, d.dname
FROM pet p LEFT JOIN emp e ON e.empno = p.empno LEFT JOIN dept d ON d.deptno = e.deptno
ORDER BY p.pname
