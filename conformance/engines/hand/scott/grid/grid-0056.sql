SELECT d.deptno, sum(b.comm) FROM bonus b JOIN emp e ON b.ename = e.ename JOIN dept d ON e.deptno = d.deptno GROUP BY d.deptno
