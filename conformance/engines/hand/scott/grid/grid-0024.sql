-- b: the dept rows reached from the group's emp rows
SELECT d.deptno, count(e.comm), count(DISTINCT d.deptno) FROM emp e JOIN dept d ON d.deptno = e.deptno GROUP BY d.deptno
