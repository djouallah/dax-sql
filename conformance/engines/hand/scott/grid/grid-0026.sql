SELECT e.deptno, count(DISTINCT d.deptno) FROM emp e LEFT JOIN dept d ON d.deptno = e.deptno GROUP BY e.deptno
