SELECT d.deptno, count(e.comm) FROM emp e JOIN dept d ON d.deptno = e.deptno WHERE e.mgr IS NOT NULL GROUP BY d.deptno
