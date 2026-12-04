SELECT d.deptno, 1, (SELECT sum(e.comm) FROM emp e WHERE e.deptno = d.deptno) FROM dept d
